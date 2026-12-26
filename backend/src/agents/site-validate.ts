import fs from "fs";
import vm from "node:vm";
import type { TaskRecord } from "../../../shared/types";
import { HttpError } from "../errors";
import { resolveSafeTaskPath } from "../paths";
import { taskStore } from "../store/memory";

export const SITE_FILES = {
  logo: "logo.svg",
  styles: "styles.css",
  tokens: "design-tokens.json",
  data: "data.json",
  store: "store.js",
  index: "index.html",
  app: "app.js",
} as const;

export function requireTask(taskId: string): TaskRecord {
  const task = taskStore.get(taskId);
  if (!task) {
    throw new HttpError(404, "TASK_NOT_FOUND", `Task ${taskId} not found`);
  }
  return task;
}

export function taskBrief(task: TaskRecord): { description: string; acceptanceCriteria: string } {
  return {
    description: task.description,
    acceptanceCriteria: task.acceptanceCriteria,
  };
}

export function invalidLlmOutput(message: string, details?: unknown): HttpError {
  return new HttpError(502, "LLM_INVALID_OUTPUT", message, details);
}

export function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw invalidLlmOutput(`${label} must be a JSON object`);
  }
  return value as Record<string, unknown>;
}

export function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw invalidLlmOutput(`${field} must be a non-empty string`);
  }
  return value;
}

export function assertJsSyntax(source: string, filename: string): void {
  try {
    new vm.Script(source, { filename });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw invalidLlmOutput(`${filename} has JavaScript syntax errors: ${detail}`);
  }
}

export function assertSvg(svg: string): void {
  const trimmed = svg.trim();
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) {
    throw invalidLlmOutput("logoSvg must be a complete SVG document");
  }
  if (/<script[\s>]/i.test(trimmed) || /\son[a-z]+\s*=/i.test(trimmed) || /javascript:/i.test(trimmed)) {
    throw invalidLlmOutput("logoSvg must not contain scripts or event handlers");
  }
}

export function hasForbiddenExternalUrl(source: string): boolean {
  const matches = source.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  return matches.some((url) => !/^https?:\/\/www\.w3\.org\//i.test(url));
}

export function assertNoExternalNetworkDeps(source: string, filename: string): void {
  if (hasForbiddenExternalUrl(source) || /\/\/cdn\./i.test(source)) {
    throw invalidLlmOutput(
      `${filename} must use relative local assets only; external network URLs are not allowed`
    );
  }
}

const REMOTE_FONT_HOST = /fonts\.(?:googleapis|gstatic|google)\.com/i;

function stripRemoteCssImports(css: string): string {
  return css
    .replace(/@import\s+url\(\s*(['"]?)(?:https?:)?\/\/[^'")]+?\1\s*\)\s*;?/gi, "")
    .replace(/@import\s+(['"])(?:https?:)?\/\/[^'"]+\1\s*;?/gi, "");
}

function stripRemoteCssUrls(css: string): string {
  return css
    .replace(/url\(\s*(['"]?)(?:https?:)?\/\/[^'")]+?\1\s*\)/gi, "none")
    .replace(/url\(\s*(['"]?)\/\/cdn\.[^'")]+?\1\s*\)/gi, "none");
}

function stripExternalUrlsInCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/https?:\/\/[^\s*]+/gi, "").replace(/\/\/cdn\.[^\s*]+/gi, "")
  );
}

/** Drop accidental remote font imports so a stray Google Fonts URL cannot fail a valid site. */
export function sanitizeCss(css: string): string {
  return stripExternalUrlsInCssComments(stripRemoteCssUrls(stripRemoteCssImports(css)));
}

function stripRemoteFontLinkTags(html: string): string {
  return html.replace(/<link\b[^>]*>/gi, (tag) => (REMOTE_FONT_HOST.test(tag) ? "" : tag));
}

function sanitizeHtmlStyleBlocks(html: string): string {
  return html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (block) => sanitizeCss(block));
}

/** Strip Google Fonts link tags and remote CSS imports from generated HTML. */
export function sanitizeHtml(html: string): string {
  return sanitizeHtmlStyleBlocks(stripRemoteCssImports(stripRemoteFontLinkTags(html)));
}

/**
 * Normalize palette hex colors from LLM output.
 * Accepts 3- or 6-digit hex, trims whitespace, and drops an 8-digit alpha suffix.
 */
export function normalizeHexColor(value: string): string | undefined {
  let color = value.trim();
  if (!color.startsWith("#") && /^[0-9a-f]{3,8}$/i.test(color)) {
    color = `#${color}`;
  }
  if (/^#[0-9a-f]{3}$/i.test(color) || /^#[0-9a-f]{6}$/i.test(color)) {
    return color;
  }
  if (/^#[0-9a-f]{4}$/i.test(color)) {
    return color.slice(0, 4);
  }
  if (/^#[0-9a-f]{8}$/i.test(color)) {
    return color.slice(0, 7);
  }
  return undefined;
}

export function readTaskText(taskId: string, relativePath: string): string {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    throw new HttpError(500, "MISSING_DELIVERABLE", `${relativePath} is missing from the task output`);
  }
  return fs.readFileSync(filePath, "utf8");
}

export function fileExistsNonEmpty(taskId: string, relativePath: string): boolean {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile() && fs.statSync(filePath).size > 0;
}

export function extractLocalAssetRefs(html: string): string[] {
  const refs = new Set<string>();
  const pattern = /\b(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    const raw = match[1].trim();
    if (!raw) continue;
    if (
      raw.startsWith("http://") ||
      raw.startsWith("https://") ||
      raw.startsWith("//") ||
      raw.startsWith("data:") ||
      raw.startsWith("mailto:") ||
      raw.startsWith("tel:") ||
      raw.startsWith("#") ||
      raw.startsWith("javascript:")
    ) {
      continue;
    }
    const cleaned = raw.replace(/^\.\//, "").split("#")[0].split("?")[0];
    if (cleaned) refs.add(cleaned);
  }
  return [...refs];
}

export function taskText(task: TaskRecord): string {
  return `${task.description}\n${task.acceptanceCriteria}`;
}

export function mentionsEcommerce(text: string): boolean {
  return /\b(cart|checkout|add[- ]to[- ]cart|shopping cart|e-?commerce)\b/i.test(text);
}

export function mentionsFilterOrSearch(text: string): boolean {
  return /\b(filter|search|gallery)\b/i.test(text);
}

export function mentionsForm(text: string): boolean {
  return /\b(form|contact|submit|confirmation|booking|reserve)\b/i.test(text);
}

export function hasInteractiveHandlers(source: string): boolean {
  return /addEventListener\s*\(|\bonclick\s*=|\bonsubmit\s*=|\.onclick\s*=|\.onsubmit\s*=/i.test(source);
}

export function hasCartHandlers(source: string): boolean {
  return /\bcart\b/i.test(source) && /(addEventListener|addToCart|add-to-cart|data-add)/i.test(source);
}

export function hasCheckoutHandlers(source: string): boolean {
  return (
    /\b(checkout|place order|order confirmation)\b/i.test(source) &&
    /(submit|checkout|addEventListener)/i.test(source)
  );
}

export function hasFilterHandlers(source: string): boolean {
  return /\b(filter|search)\b/i.test(source) && hasInteractiveHandlers(source);
}

export function hasFormHandlers(source: string): boolean {
  return /\b(form|submit|contact|confirm)/i.test(source) && /(submit|addEventListener)/i.test(source);
}
