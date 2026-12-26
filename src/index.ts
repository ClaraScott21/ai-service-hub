import express from "express";
import { getPort } from "../backend/src/config";
import { bootstrapApp } from "./bootstrap";

const app = await bootstrapApp();

const startedDirectly = process.argv[1]?.includes("src/index") || process.argv[1]?.endsWith("index.ts");
if (startedDirectly && !process.env.VERCEL && !process.env.CURSOR_APP_ID) {
  const port = getPort();
  const host = process.env.HOST || "0.0.0.0";
  app.listen(port, host, () => {
    console.log(`AgentTrust listening on http://${host}:${port}`);
  });
}

export default app;

void express;
