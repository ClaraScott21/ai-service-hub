import { TaskStatus } from "../../shared/types";
import { restoreDeveloperAgentsFromDatabase } from "./agents/registry";
import { createApp } from "./app";
import { getPort, isMockLlmRequested, mockLlmBlockedReason } from "./config";
import { flushPersistence, loadDatabaseSnapshot, restoreGeneratedFiles } from "./persist";
import { scheduleDeadline } from "./services/delivery";
import { taskStore } from "./store/memory";
import { reputationStore } from "./store/reputation";
import { replaceTaskAccessHashes } from "./taskAccess";

const port = getPort();
const host = process.env.HOST || "0.0.0.0";

async function main() {
  try {
    const snapshot = await loadDatabaseSnapshot();
    if (snapshot) {
      taskStore.replaceAll(snapshot.tasks, snapshot.messages);
      reputationStore.replaceAll(snapshot.scores);
      restoreGeneratedFiles(snapshot.files);
      replaceTaskAccessHashes(snapshot.accessHashes);
      restoreDeveloperAgentsFromDatabase(snapshot.developerAgents);
      await flushPersistence();
    }
  } catch (error) {
    console.error(
      "AgentTrust could not load saved tasks",
      error instanceof Error ? error.message : error
    );
  }
  for (const task of taskStore.list()) {
    if (task.status === TaskStatus.Funded || task.status === TaskStatus.Running) scheduleDeadline(task);
  }
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`AgentTrust listening on http://${host}:${port}`);
    if (isMockLlmRequested()) {
      const blocked = mockLlmBlockedReason();
      console.warn(
        blocked
          ? `MOCK_LLM=true is ignored because ${blocked}.`
          : "TEST AI mode is ON (MOCK_LLM=true). No AI provider is called. Payments are still real testnet USDC."
      );
    }
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
