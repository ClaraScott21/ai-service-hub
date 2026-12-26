import cors from "cors";
import express from "express";
import { getFrontendOrigin } from "./config";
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

  app.use("/api", healthRouter);
  app.use("/api", agentsRouter);
  app.use("/api", clarifyRouter);
  app.use("/api", tasksRouter);
  app.use(previewRouter);

  attachFrontendStatic(app);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  });

  return app;
}
