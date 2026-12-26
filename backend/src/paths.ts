import fs from "fs";
import path from "path";
import { GENERATED_ROOT } from "./config";
import { HttpError } from "./errors";
import { persistDeliverableFile } from "./persist";
import { requireTaskId } from "./validation";

export function taskOutputDir(taskId: string): string {
  const id = requireTaskId(taskId);
  return path.join(GENERATED_ROOT, id);
}

export function ensureTaskOutputDir(taskId: string): string {
  const dir = taskOutputDir(taskId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function writeTaskFile(taskId: string, relativePath: string, contents: string | Buffer): string {
  const dir = ensureTaskOutputDir(taskId);
  const resolved = resolveSafeTaskPath(taskId, relativePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, contents);
  persistDeliverableFile(taskId, relativePath, contents);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Failed to write ${relativePath} for ${taskId}`);
  }
  if (!resolved.startsWith(dir)) {
    throw new Error("Refusing to write outside the task output directory");
  }
  return resolved;
}

export function resolveSafeTaskPath(taskId: string, relativePath: string): string {
  const dir = taskOutputDir(taskId);
  const decoded = decodeURIComponent(relativePath || "");
  if (decoded.includes("\0")) {
    throw new HttpError(400, "INVALID_PATH", "Path contains a null byte");
  }
  const normalized = decoded.replace(/\\/g, "/");
  if (path.isAbsolute(normalized) || normalized.split("/").includes("..")) {
    throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
  }
  const resolved = path.resolve(dir, normalized);
  const root = path.resolve(dir);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
  }
  return resolved;
}

export function contentTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".ico":
      return "image/x-icon";
    case ".txt":
    case ".md":
      return "text/plain; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}
