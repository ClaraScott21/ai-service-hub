import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { getFrontendOrigin } from "./config";
import { sendError } from "./errors";
import { agentsRouter } from "./routes/agents";
import { clarifyRouter } from "./routes/clarify";
import { healthRouter } from "./routes/health";
import { previewRouter } from "./routes/preview";
import { tasksRouter } from "./routes/tasks";
import { attachFrontendStatic } from "./static";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(cors({ origin: getFrontendOrigin(), exposedHeaders: ["X-Task-Access-Token"] }));
  app.use(express.json({ limit: "1mb" }));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.parse.failed") {
      res.status(400).json({ error: "Request body must be valid JSON", code: "INVALID_JSON" });
      return;
    }
    if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.too.large") {
      res.status(413).json({ error: "Request body is too large", code: "PAYLOAD_TOO_LARGE" });
      return;
    }
    next(err);
  });

  app.use("/api", healthRouter);
  app.use("/api", agentsRouter);
  app.use("/api", clarifyRouter);
  app.use("/api", tasksRouter);
  app.use(previewRouter);

  attachFrontendStatic(app);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    sendError(res, err);
  });

  return app;
}
