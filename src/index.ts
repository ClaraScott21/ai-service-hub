import express from "express";
import { createApp } from "../backend/src/app";
import { getPort } from "../backend/src/config";
import { loadDatabaseSnapshot, restoreGeneratedFiles } from "../backend/src/persist";
import { taskStore } from "../backend/src/store/memory";
import { reputationStore } from "../backend/src/store/reputation";
import { replaceTaskAccessHashes } from "../backend/src/taskAccess";

const snapshot = await loadDatabaseSnapshot();
if (snapshot) {
  taskStore.replaceAll(snapshot.tasks, snapshot.messages);
  reputationStore.replaceAll(snapshot.scores);
  restoreGeneratedFiles(snapshot.files);
  replaceTaskAccessHashes(snapshot.accessHashes);
}

const app = createApp();

if (!process.env.VERCEL) {
  const port = getPort();
  const host = process.env.HOST || "0.0.0.0";
  app.listen(port, host, () => {
    console.log(`AgentTrust listening on http://${host}:${port}`);
  });
}

export default app;
