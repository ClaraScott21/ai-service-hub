import fs from "fs";
import path from "path";
import { Router } from "express";
import { HttpError, sendError } from "../errors";
import { contentTypeFor, resolveSafeTaskPath, taskOutputDir } from "../paths";
import { restoreDeliverableFile } from "../persist";
import { taskStore } from "../store/memory";
import { requireTaskId } from "../validation";

export const previewRouter = Router();

async function servePreview(taskIdParam: string, relativePath: string, res: import("express").Response) {
  try {
    const taskId = requireTaskId(taskIdParam);
    const task = taskStore.get(taskId);
    if (!task) {
      throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
    }

    const requested = relativePath && relativePath !== "/" ? relativePath : "index.html";
    let filePath = resolveSafeTaskPath(taskId, requested);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      const restored = await restoreDeliverableFile(taskId, requested);
      if (restored) filePath = restored;
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      throw new HttpError(404, "PREVIEW_NOT_FOUND", "Preview file not found");
    }

    const root = path.resolve(taskOutputDir(taskId));
    if (!path.resolve(filePath).startsWith(root + path.sep) && path.resolve(filePath) !== root) {
      throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
    }

    res.setHeader("Content-Type", contentTypeFor(filePath));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    sendError(res, error);
  }
}

previewRouter.get("/preview/:taskId", (req, res) => {
  void servePreview(req.params.taskId, "index.html", res);
});

previewRouter.get("/preview/:taskId/", (req, res) => {
  void servePreview(req.params.taskId, "index.html", res);
});

previewRouter.get("/preview/:taskId/*", (req, res) => {
  const wildcard = (req.params as Record<string, string>)[0] || "";
  void servePreview(req.params.taskId, wildcard, res);
});
