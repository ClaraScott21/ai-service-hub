import fs from "fs";
import path from "path";
import { Router } from "express";
import { INTERNAL_TASK_FILES, renderDeliverablePreviewHtml } from "../agents/deliverable-files";
import { HttpError, sendError } from "../errors";
import { contentTypeFor, resolveSafeTaskPath, taskOutputDir } from "../paths";
import { restoreDeliverableFile, restoreTaskDeliverableFiles } from "../persist";
import { taskStore } from "../store/memory";
import { requirePreviewAccess } from "../taskAccess";
import { requireTaskId } from "../validation";

export const previewRouter = Router();

function isRootPreviewRequest(relativePath: string): boolean {
  return !relativePath || relativePath === "/" || relativePath === "index.html";
}

function fileExists(filePath: string): boolean {
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
}

const PREVIEW_CSP =
  "sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads";

function setPreviewHeaders(res: import("express").Response, contentType: string): void {
  res.setHeader("Content-Type", contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Access-Control-Allow-Origin", "*");
  // Keep agent HTML/JS/SVG on a unique origin so it cannot read the app's localStorage.
  res.setHeader("Content-Security-Policy", PREVIEW_CSP);
}

async function servePreview(
  taskIdParam: string,
  token: string,
  relativePath: string,
  res: import("express").Response
) {
  try {
    const taskId = requireTaskId(taskIdParam);
    requirePreviewAccess(taskId, token);
    const task = taskStore.get(taskId);
    if (!task) {
      throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
    }

    const requested = relativePath && relativePath !== "/" ? relativePath : "index.html";
    const requestedName = requested.replace(/\\/g, "/").split("/").filter(Boolean).pop() || "";
    if (INTERNAL_TASK_FILES.has(requestedName) || INTERNAL_TASK_FILES.has(requested.replace(/\\/g, "/"))) {
      throw new HttpError(404, "PREVIEW_NOT_FOUND", "Preview file not found");
    }
    let filePath = resolveSafeTaskPath(taskId, requested);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!fileExists(filePath)) {
      const restored = await restoreDeliverableFile(taskId, requested);
      if (restored) filePath = restored;
    }

    if (!fileExists(filePath) && isRootPreviewRequest(relativePath || requested)) {
      await restoreTaskDeliverableFiles(taskId);
      if (!fileExists(filePath)) {
        const html = renderDeliverablePreviewHtml(task);
        if (html) {
          setPreviewHeaders(res, "text/html; charset=utf-8");
          res.send(html);
          return;
        }
      }
    }

    if (!fileExists(filePath)) {
      throw new HttpError(404, "PREVIEW_NOT_FOUND", "Preview file not found");
    }

    const root = path.resolve(taskOutputDir(taskId));
    if (!path.resolve(filePath).startsWith(root + path.sep) && path.resolve(filePath) !== root) {
      throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
    }

    setPreviewHeaders(res, contentTypeFor(filePath));
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    sendError(res, error);
  }
}

previewRouter.get("/preview/:taskId/:token", (req, res) => {
  void servePreview(req.params.taskId, req.params.token, "index.html", res);
});

previewRouter.get("/preview/:taskId/:token/", (req, res) => {
  void servePreview(req.params.taskId, req.params.token, "index.html", res);
});

previewRouter.get("/preview/:taskId/:token/*", (req, res) => {
  const wildcard = (req.params as Record<string, string>)[0] || "";
  void servePreview(req.params.taskId, req.params.token, wildcard, res);
});

previewRouter.get("/preview/:taskId", (_req, res) => {
  sendError(res, new HttpError(404, "TASK_NOT_FOUND", "Task not found"));
});

previewRouter.get("/preview/:taskId/", (_req, res) => {
  sendError(res, new HttpError(404, "TASK_NOT_FOUND", "Task not found"));
});

previewRouter.get("/preview/:taskId/*", (_req, res) => {
  sendError(res, new HttpError(404, "TASK_NOT_FOUND", "Task not found"));
});
