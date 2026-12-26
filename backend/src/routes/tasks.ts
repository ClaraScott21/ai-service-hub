import { Router } from "express";
import type { ApiError } from "../../../shared/types";
import { taskStore } from "../store/memory";

export const tasksRouter = Router();

function notImplemented(res: { status: (code: number) => { json: (body: ApiError) => void } }, route: string) {
  const body: ApiError = {
    error: `${route} is stubbed. Member 3 must implement this against /shared/types.ts. Do not return fake plans, receipts, or rulings.`,
    code: "NOT_IMPLEMENTED",
  };
  res.status(501).json(body);
}

tasksRouter.post("/tasks/plan", (_req, res) => {
  notImplemented(res, "POST /api/tasks/plan");
});

tasksRouter.post("/tasks/:id/confirm-funded", (_req, res) => {
  notImplemented(res, "POST /api/tasks/:id/confirm-funded");
});

tasksRouter.get("/tasks/:id", (req, res) => {
  const task = taskStore.get(req.params.id);
  if (!task) {
    const body: ApiError = { error: "Task not found", code: "TASK_NOT_FOUND" };
    res.status(404).json(body);
    return;
  }
  res.json({ task });
});

tasksRouter.post("/tasks/:id/approve", (_req, res) => {
  notImplemented(res, "POST /api/tasks/:id/approve");
});

tasksRouter.post("/tasks/:id/dispute", (_req, res) => {
  notImplemented(res, "POST /api/tasks/:id/dispute");
});

tasksRouter.post("/tasks/:id/ruling", (_req, res) => {
  notImplemented(res, "POST /api/tasks/:id/ruling");
});
