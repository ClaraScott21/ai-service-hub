import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { healthRouter } from "./routes/health";
import { agentsRouter } from "./routes/agents";
import { tasksRouter } from "./routes/tasks";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);
const origin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

app.use(cors({ origin }));
app.use(express.json());

app.use("/api", healthRouter);
app.use("/api", agentsRouter);
app.use("/api", tasksRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
});

app.listen(port, () => {
  console.log(`AgentTrust backend listening on http://localhost:${port}`);
});
