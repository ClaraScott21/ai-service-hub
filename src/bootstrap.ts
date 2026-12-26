import { restoreDeveloperAgentsFromDatabase } from "../backend/src/agents/registry";
import { createApp } from "../backend/src/app";
import { flushPersistence, loadDatabaseSnapshot, restoreGeneratedFiles } from "../backend/src/persist";
import { taskStore } from "../backend/src/store/memory";
import { reputationStore } from "../backend/src/store/reputation";
import { replaceTaskAccessHashes } from "../backend/src/taskAccess";

export async function bootstrapApp() {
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
  return createApp();
}
