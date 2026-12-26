import {
  SubtaskStatus,
  TaskStatus,
  type Deliverable,
  type TaskRecord,
} from "../../../shared/types";
import { getPublicBaseUrl } from "../config";
import { chainVerifier } from "../services/chain";
import { reputationStore } from "../store/reputation";
import { taskStore } from "../store/memory";
import { runBackendAgent } from "./backend-agent";
import { runFrontendAgent } from "./frontend";
import { recordMessage } from "./messages";
import { setAgentBusy } from "./registry";
import { runTestingAgent } from "./testing";

function updateSubtask(
  task: TaskRecord,
  agentId: string,
  status: SubtaskStatus,
  result?: Deliverable
): TaskRecord {
  return {
    ...task,
    subtasks: task.subtasks.map((subtask) =>
      subtask.assignedAgent === agentId ? { ...subtask, status, result } : subtask
    ),
  };
}

export async function runAgentPipeline(taskId: string): Promise<TaskRecord> {
  let task = taskStore.get(taskId);
  if (!task) {
    throw new Error(`Task ${taskId} not found`);
  }

  const selected = task.selectedAgents;
  for (const agentId of selected) setAgentBusy(agentId, true);

  try {
    task = taskStore.set({ ...task, status: TaskStatus.Running });
    recordMessage({
      taskId,
      fromAgent: "orchestrator",
      toAgent: "frontend_agent",
      action: "execute_task",
      requirements: { description: task.description },
      budgetUsdc: task.quotedPriceUsdc,
      status: "running",
      summary: "Orchestrator started the funded agent pipeline.",
    });

    if (selected.includes("backend_agent")) {
      task = taskStore.set(updateSubtask(task, "backend_agent", SubtaskStatus.Running));
      const backendDeliverable = await runBackendAgent(taskId);
      task = taskStore.set({
        ...updateSubtask(task, "backend_agent", SubtaskStatus.Completed, backendDeliverable),
        deliverables: [...task.deliverables, backendDeliverable],
      });
    }

    if (selected.includes("frontend_agent")) {
      task = taskStore.set(updateSubtask(task, "frontend_agent", SubtaskStatus.Running));
      if (selected.includes("design_agent")) {
        task = taskStore.set(updateSubtask(task, "design_agent", SubtaskStatus.Running));
      }
      const frontendDeliverable = await runFrontendAgent(taskId);
      const previewUrl = `${getPublicBaseUrl()}/preview/${taskId}/`;
      frontendDeliverable.previewUrl = previewUrl;
      task = taskStore.get(taskId)!;
      task = taskStore.set({
        ...updateSubtask(
          updateSubtask(task, "frontend_agent", SubtaskStatus.Completed, frontendDeliverable),
          "design_agent",
          SubtaskStatus.Completed,
          {
            type: "design",
            location: `generated/${taskId}/assets/logo.svg`,
            summary: "Design Agent delivered logo and brand assets after being hired by frontend_agent.",
            verified: false,
          }
        ),
        deliverables: [...task.deliverables, frontendDeliverable],
      });
    }

    task = taskStore.set(updateSubtask(task, "testing_agent", SubtaskStatus.Running));
    const { deliverable, report } = await runTestingAgent(taskId);
    task = taskStore.get(taskId)!;

    if (!report.passed) {
      reputationStore.adjust(selected, -5);
      return taskStore.set({
        ...updateSubtask(task, "testing_agent", SubtaskStatus.Failed, deliverable),
        deliverables: [...task.deliverables, deliverable],
        status: TaskStatus.Failed,
      });
    }

    const verifiedDeliverables = [...task.deliverables, deliverable].map((item) => ({
      ...item,
      verified: true,
    }));

    if (task.escrowAddress && task.onChainTaskId) {
      await chainVerifier.submitWorkIfConfigured({
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId,
        deliverableUri: `${getPublicBaseUrl()}/preview/${taskId}/`,
      });
    }

    reputationStore.adjust(selected, 2);
    return taskStore.set({
      ...updateSubtask(task, "testing_agent", SubtaskStatus.Completed, deliverable),
      deliverables: verifiedDeliverables,
      status: TaskStatus.Submitted,
      metadataUri: `${getPublicBaseUrl()}/preview/${taskId}/`,
    });
  } catch (error) {
    const current = taskStore.get(taskId);
    if (current) {
      taskStore.set({ ...current, status: TaskStatus.Failed });
    }
    throw error;
  } finally {
    for (const agentId of selected) setAgentBusy(agentId, false);
  }
}
