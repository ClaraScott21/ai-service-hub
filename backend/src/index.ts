import { restoreDeveloperAgentsFromDatabase } from "./agents/registry";
import { createApp } from "./app";
import { getPort } from "./config";
import { flushPersistence, loadDatabaseSnapshot, restoreGeneratedFiles } from "./persist";
import { taskStore } from "./store/memory";
import { reputationStore } from "./store/reputation";

const port = getPort();
const host = process.env.HOST || "0.0.0.0";

async function main() {
  const snapshot = await loadDatabaseSnapshot();
  if (snapshot) {
    taskStore.replaceAll(snapshot.tasks, snapshot.messages);
    reputationStore.replaceAll(snapshot.scores);
    restoreGeneratedFiles(snapshot.files);
    restoreDeveloperAgentsFromDatabase(snapshot.developerAgents);
    await flushPersistence();
  }
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`AgentTrust listening on http://${host}:${port}`);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
