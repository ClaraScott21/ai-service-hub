import {
  EscrowTaskStatus,
  SubtaskStatus,
  TaskStatus,
  type Deliverable,
  type TaskRecord,
} from "../../../shared/types";
import { getPublicBaseUrl } from "../config";
import { chainVerifier } from "../services/chain";
import {
  assertDeliveryOpen,
  DeliveryClosedError,
  isGivenUp,
  settleDelivery,
  submitWorkInTime,
} from "../services/delivery";
import { labelTestAi } from "../services/test-ai-label";
import { flushPersistence } from "../persist";
import { reputationStore } from "../store/reputation";
import { taskStore } from "../store/memory";
import { runExternalAgentWebhook, verifyExternalAgentWebhook } from "../services/externalAgent";
import { runBackendAgent } from "./backend-agent";
import { runFrontendAgent } from "./frontend";
import { errorSummary, recordMessage } from "./messages";
import { validateDeveloperDeliverableStructure } from "./non-website-verify";
import {
  getAgentEndpointUrl,
  isDeveloperWebhookVerified,
  isPreRegisteredAgentId,
  markDeveloperWebhookVerified,
  setAgentBusy,
} from "./registry";
import { runTestingAgent, verificationFailureSummary } from "./testing";
import { taskIncludesWebsiteAgents } from "./deliverable-files";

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

/** Runs the agents. A failed or late task is refunded on-chain when the escrow supports it. */
export async function runAgentPipeline(taskId: string): Promise<TaskRecord> {
  try {
    await runPipeline(taskId);
  } finally {
    await settleDelivery(taskId);
    await flushPersistence();
  }
  return taskStore.get(taskId)!;
}

async function runPipeline(taskId: string): Promise<TaskRecord> {
  let task = taskStore.get(taskId);
  if (!task) {
    throw new Error(`Task ${taskId} not found`);
  }

  const selected = task.selectedAgents;
  /** Stops the pipeline instead of overwriting a task that is late or already refunded. */
  const save = (next: TaskRecord): TaskRecord => {
    assertDeliveryOpen(taskId);
    return taskStore.set(next);
  };
  for (const agentId of selected) setAgentBusy(agentId, true);

  try {
    task = save({ ...task, status: TaskStatus.Running });
    const starterAgent =
      selected.find((agentId) => agentId !== "testing_agent") || selected[0] || "testing_agent";
    recordMessage({
      taskId,
      fromAgent: "orchestrator",
      toAgent: starterAgent,
      action: "execute_task",
      requirements: { description: task.description },
      budgetUsdc: task.quotedPriceUsdc,
      status: "running",
      summary: "Orchestrator started the funded agent pipeline.",
    });

    if (selected.includes("backend_agent")) {
      task = save(updateSubtask(task, "backend_agent", SubtaskStatus.Running));
      const backendDeliverable = await runBackendAgent(taskId);
      task = save({
        ...updateSubtask(task, "backend_agent", SubtaskStatus.Completed, backendDeliverable),
        deliverables: [...task.deliverables, backendDeliverable],
      });
    }

    if (selected.includes("frontend_agent")) {
      task = save(updateSubtask(task, "frontend_agent", SubtaskStatus.Running));
      if (selected.includes("design_agent")) {
        task = save(updateSubtask(task, "design_agent", SubtaskStatus.Running));
      }
      const frontendDeliverable = await runFrontendAgent(taskId);
      const previewUrl = `${getPublicBaseUrl()}/preview/${taskId}/`;
      frontendDeliverable.previewUrl = previewUrl;
      task = taskStore.get(taskId)!;
      task = save({
        ...updateSubtask(
          updateSubtask(task, "frontend_agent", SubtaskStatus.Completed, frontendDeliverable),
          "design_agent",
          SubtaskStatus.Completed,
          {
            type: "design",
            location: `generated/${taskId}/logo.svg`,
            summary: labelTestAi(
              "Design Agent delivered a custom logo and brand assets after being hired by frontend_agent."
            ),
            verified: false,
          }
        ),
        deliverables: [...task.deliverables, frontendDeliverable],
      });
    }

    for (const agentId of selected) {
      if (isPreRegisteredAgentId(agentId)) continue;
      const endpointUrl = getAgentEndpointUrl(agentId);
      if (endpointUrl && !isDeveloperWebhookVerified(agentId)) {
        try {
          await verifyExternalAgentWebhook(endpointUrl);
          markDeveloperWebhookVerified(agentId);
        } catch (error) {
          assertDeliveryOpen(taskId);
          const summary =
            error instanceof Error ? error.message : `Registered agent ${agentId} webhook is not verified.`;
          recordMessage({
            taskId,
            fromAgent: agentId,
            toAgent: "orchestrator",
            action: "deliverable_ready",
            status: "failed",
            summary,
          });
          reputationStore.adjust(selected, -5);
          return save({
            ...updateSubtask(task, agentId, SubtaskStatus.Failed),
            status: TaskStatus.Failed,
          });
        }
      }
      const subtask = task.subtasks.find((item) => item.assignedAgent === agentId);
      task = save(updateSubtask(task, agentId, SubtaskStatus.Running));
      recordMessage({
        taskId,
        fromAgent: "orchestrator",
        toAgent: agentId,
        action: "execute_task",
        requirements: { description: subtask?.description || task.description },
        budgetUsdc: subtask?.priceUsdc || task.quotedPriceUsdc,
        status: "running",
        summary: `Orchestrator dispatched ${agentId} to its registered webhook.`,
      });

      if (!endpointUrl) {
        const summary = `Registered agent ${agentId} has no endpointUrl, so the webhook was not called.`;
        recordMessage({
          taskId,
          fromAgent: agentId,
          toAgent: "orchestrator",
          action: "deliverable_ready",
          status: "failed",
          summary,
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...updateSubtask(task, agentId, SubtaskStatus.Failed),
          status: TaskStatus.Failed,
        });
      }

      try {
        const result = await runExternalAgentWebhook({
          taskId,
          agentId,
          endpointUrl,
          description: subtask?.description || task.description,
          budgetUsdc: subtask?.priceUsdc || task.quotedPriceUsdc || task.budgetUsdc,
        });
        task = taskStore.get(taskId)!;
        task = save({
          ...updateSubtask(task, agentId, SubtaskStatus.Completed, result.deliverable),
          deliverables: [...task.deliverables, result.deliverable],
        });
        recordMessage({
          taskId,
          fromAgent: agentId,
          toAgent: "orchestrator",
          action: "deliverable_ready",
          status: "completed",
          deliverable: result.deliverable,
          summary: result.summary,
          evidence: result.files.map((file) => `generated/${taskId}/${file}`),
        });
      } catch (error) {
        assertDeliveryOpen(taskId);
        const summary =
          error instanceof Error ? error.message : `External agent ${agentId} webhook failed`;
        recordMessage({
          taskId,
          fromAgent: agentId,
          toAgent: "orchestrator",
          action: "deliverable_ready",
          status: "failed",
          summary,
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...updateSubtask(taskStore.get(taskId)!, agentId, SubtaskStatus.Failed),
          status: TaskStatus.Failed,
        });
      }
    }

    const previewUri = `${getPublicBaseUrl()}/preview/${taskId}/`;
    let verificationSummary = "Deliverables passed Testing Agent verification";

    if (selected.includes("testing_agent")) {
      task = save(updateSubtask(task, "testing_agent", SubtaskStatus.Running));
      const { deliverable, report } = await runTestingAgent(taskId);
      task = taskStore.get(taskId)!;

      if (!report.passed) {
        const summary = verificationFailureSummary(report, taskIncludesWebsiteAgents(selected));
        recordMessage({
          taskId,
          fromAgent: "testing_agent",
          toAgent: "orchestrator",
          action: "pipeline_failed",
          status: "failed",
          summary,
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...updateSubtask(task, "testing_agent", SubtaskStatus.Failed, deliverable),
          deliverables: [...task.deliverables, deliverable],
          status: TaskStatus.Failed,
        });
      }

      const verifiedDeliverables = [...task.deliverables, deliverable].map((item) => ({
        ...item,
        verified: true,
        previewUrl: previewUri,
      }));

      task = save({
        ...updateSubtask(task, "testing_agent", SubtaskStatus.Completed, deliverable),
        deliverables: verifiedDeliverables,
        status: TaskStatus.Running,
        metadataUri: previewUri,
      });
    } else {
      const validation = validateDeveloperDeliverableStructure(taskId);
      if (!validation.passed) {
        recordMessage({
          taskId,
          fromAgent: "orchestrator",
          toAgent: "client",
          action: "pipeline_failed",
          status: "failed",
          summary: validation.detail,
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...task,
          status: TaskStatus.Failed,
        });
      }

      verificationSummary = "Deliverables passed file validation";
      const verifiedDeliverables = task.deliverables.map((item) => ({
        ...item,
        verified: true,
        previewUrl: previewUri,
      }));
      task = save({
        ...task,
        deliverables: verifiedDeliverables,
        status: TaskStatus.Running,
        metadataUri: previewUri,
      });
    }

    reputationStore.adjust(selected, 2);

    if (!task.escrowAddress || !task.onChainTaskId) {
      recordMessage({
        taskId,
        fromAgent: "orchestrator",
        toAgent: "client",
        action: "submit_work_pending",
        status: "pending",
        summary: `${verificationSummary}, but the task is missing escrow funding data so on-chain submitWork cannot be confirmed. approveWork and raiseDispute would revert until submitWork lands.`,
      });
      return task;
    }

    let submitError: string | undefined;
    try {
      await submitWorkInTime(taskId, {
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId,
        deliverableUri: previewUri,
      });
    } catch (error) {
      if (error instanceof DeliveryClosedError) throw error;
      submitError = error instanceof Error ? error.message : String(error);
    }

    let onChainStatus: EscrowTaskStatus | undefined;
    try {
      const onChain = await chainVerifier.readTask(task.escrowAddress, task.onChainTaskId);
      onChainStatus = onChain.status;
    } catch (error) {
      submitError = submitError || (error instanceof Error ? error.message : String(error));
    }

    const submittedOnChain =
      onChainStatus === EscrowTaskStatus.Submitted ||
      onChainStatus === EscrowTaskStatus.Disputed ||
      onChainStatus === EscrowTaskStatus.Released ||
      onChainStatus === EscrowTaskStatus.Refunded;

    if (submittedOnChain) {
      // Not save(): the work is on-chain, also when the deadline passes in this moment.
      return taskStore.set({
        ...task,
        status: TaskStatus.Submitted,
        metadataUri: previewUri,
      });
    }

    recordMessage({
      taskId,
      fromAgent: "orchestrator",
      toAgent: "client",
      action: "submit_work_pending",
      status: "pending",
      summary: `${verificationSummary}, but on-chain submitWork has not landed yet. approveWork and raiseDispute will revert until the agent wallet submits work on Arbitrum Sepolia.`,
      evidence: [
        submitError ||
          "AGENT_PRIVATE_KEY is missing or submitWork was not confirmed on-chain.",
      ],
    });
    return taskStore.get(taskId)!;
  } catch (error) {
    // settleDelivery closes this task after it has checked the escrow.
    if (error instanceof DeliveryClosedError) return taskStore.get(taskId)!;
    const current = taskStore.get(taskId);
    // Closed by the deadline while this agent worked. Keep that status.
    if (current?.deliveryDeadline && isGivenUp(current)) return current;
    if (current) {
      const summary = errorSummary(error);
      recordMessage({
        taskId,
        fromAgent: "orchestrator",
        toAgent: "client",
        action: "pipeline_failed",
        status: "failed",
        summary,
      });
      taskStore.set({
        ...current,
        status: TaskStatus.Failed,
        subtasks: current.subtasks.map((subtask) =>
          subtask.status === SubtaskStatus.Running
            ? { ...subtask, status: SubtaskStatus.Failed }
            : subtask
        ),
      });
    }
    throw error;
  } finally {
    for (const agentId of selected) setAgentBusy(agentId, false);
  }
}
