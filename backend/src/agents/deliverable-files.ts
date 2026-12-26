import fs from "fs";
import path from "path";
import type { TaskRecord } from "../../../shared/types";
import { resolveSafeTaskPath, taskOutputDir } from "../paths";

export const WEBSITE_AGENT_IDS = ["frontend_agent", "design_agent", "backend_agent"] as const;

/** Files written by the backend itself, not by a hired agent. */
export const INTERNAL_TASK_FILES = new Set(["messages.json", "test-report.json"]);

const TEXT_EXTENSIONS = new Set([
  ".md",
  ".txt",
  ".json",
  ".html",
  ".css",
  ".js",
  ".svg",
  ".csv",
  ".xml",
  ".yml",
  ".yaml",
]);

export function taskIncludesWebsiteAgents(selectedAgents: string[]): boolean {
  return selectedAgents.some((id) => (WEBSITE_AGENT_IDS as readonly string[]).includes(id));
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function walkFiles(root: string, relativeDir = ""): string[] {
  const dir = relativeDir ? path.join(root, relativeDir) : root;
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];

  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relative = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      found.push(...walkFiles(root, relative));
      continue;
    }
    if (entry.isFile()) found.push(relative.replace(/\\/g, "/"));
  }
  return found;
}

export function listTaskFiles(taskId: string): string[] {
  return walkFiles(taskOutputDir(taskId)).sort();
}

export function listDeliverableFiles(taskId: string): string[] {
  return listTaskFiles(taskId).filter((relative) => !INTERNAL_TASK_FILES.has(relative));
}

export function readTaskFileIfPresent(taskId: string, relativePath: string): string | null {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return null;
  return fs.readFileSync(filePath, "utf8");
}

export function fileIsNonEmptyText(taskId: string, relativePath: string): boolean {
  const contents = readTaskFileIfPresent(taskId, relativePath);
  return contents !== null && contents.trim().length > 0;
}

export function isPreviewableTextFile(relativePath: string): boolean {
  return TEXT_EXTENSIONS.has(path.extname(relativePath).toLowerCase());
}

function prettyContents(relativePath: string, contents: string): string {
  if (path.extname(relativePath).toLowerCase() !== ".json") return contents;
  try {
    return JSON.stringify(JSON.parse(contents), null, 2);
  } catch {
    return contents;
  }
}

export function renderDeliverablePreviewHtml(task: TaskRecord): string | null {
  const files = listDeliverableFiles(task.id);
  if (files.length === 0) return null;

  const sections = files
    .map((relative) => {
      const href = `./${relative.split("/").map(encodeURIComponent).join("/")}`;
      const contents = readTaskFileIfPresent(task.id, relative);
      const body =
        contents === null
          ? `<p class="missing">This file could not be read.</p>`
          : isPreviewableTextFile(relative)
            ? `<pre>${escapeHtml(prettyContents(relative, contents))}</pre>`
            : `<p class="binary">Binary or unsupported file. <a href="${escapeHtml(href)}">Download ${escapeHtml(relative)}</a></p>`;
      return `<section class="file" id="${escapeHtml(relative)}">
  <h2><a href="${escapeHtml(href)}">${escapeHtml(relative)}</a></h2>
  ${body}
</section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Delivered files for ${escapeHtml(task.id)}</title>
  <style>
    :root { color-scheme: light; }
    body { margin: 0; font-family: Georgia, "Times New Roman", serif; background: #f8fafc; color: #0f172a; }
    header { padding: 20px 24px; background: #0f172a; color: #f8fafc; }
    header p { margin: 8px 0 0; color: #cbd5e1; }
    main { max-width: 960px; margin: 0 auto; padding: 24px; }
    nav { margin: 0 0 24px; }
    nav a { color: #0f766e; }
    .file { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 18px; margin: 0 0 16px; }
    h1, h2 { margin: 0 0 12px; }
    h2 { font-size: 1.05rem; }
    h2 a { color: inherit; text-decoration: none; }
    pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9rem; line-height: 1.45; }
    .missing, .binary { margin: 0; color: #475569; }
  </style>
</head>
<body>
  <header>
    <h1>Delivered files</h1>
    <p>${escapeHtml(task.description)}</p>
  </header>
  <main>
    <nav>
      ${files.map((relative) => `<a href="#${escapeHtml(relative)}">${escapeHtml(relative)}</a>`).join(" · ")}
    </nav>
    ${sections}
  </main>
</body>
</html>
`;
}
