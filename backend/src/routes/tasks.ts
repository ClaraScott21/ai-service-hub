import { Router } from "express";
import {
  DisputeRuling,
  DisputeStatus,
  TaskStatus,
  type ApproveTaskRequest,
  type ConfirmFundedRequest,
  type DisputeTaskRequest,
  type GetTaskResponse,
  type RulingTaskRequest,
} from "../../../shared/types";
import { CHAIN_CONFIG } from "../../../shared/types";
import { runAgentPipeline } from "../agents/pipeline";
import { asyncHandler, HttpError } from "../errors";
import { parsePlanRequest, planTask } from "../orchestrator";
import { chainVerifier } from "../services/chain";
import { pinataClient } from "../services/pinata";
import { reputationStore } from "../store/reputation";
import { taskStore } from "../store/memory";
import {
  requireAddress,
  requireString,
  requireTaskId,
  requireTxHash,
} from "../validation";

export const tasksRouter = Router();

function getTaskOrThrow(id: string) {
  const task = taskStore.get(id);
  if (!task) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
  }
  return task;
}

function taskResponse(taskId: string): GetTaskResponse & { messages: ReturnType<typeof taskStore.getMessages> } {
  return {
    task: getTaskOrThrow(taskId),
    messages: taskStore.getMessages(taskId),
  };
}

tasksRouter.post(
  "/tasks/plan",
  asyncHandler(async (req, res) => {
    const request = parsePlanRequest(req.body);
    const task = await planTask(request);
    res.status(201).json({ task });
  })
);

tasksRouter.post(
  "/tasks/:id/confirm-funded",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    if (task.status !== TaskStatus.AwaitingFunding && task.status !== TaskStatus.Planned) {
      throw new HttpError(409, "INVALID_STATUS", `Task cannot be funded from status ${task.status}`);
    }

    const body = req.body as Partial<ConfirmFundedRequest>;
    const payload: ConfirmFundedRequest = {
      txHash: requireTxHash(body.txHash, "txHash"),
      escrowAddress: requireAddress(body.escrowAddress, "escrowAddress"),
      onChainTaskId: requireString(body.onChainTaskId, "onChainTaskId"),
    };

    if (!task.acceptanceCriteriaHash) {
      throw new HttpError(500, "MISSING_CRITERIA_HASH", "Planned task is missing acceptanceCriteriaHash");
    }

    await chainVerifier.verifyCreateTask({
      txHash: payload.txHash,
      escrowAddress: payload.escrowAddress,
      onChainTaskId: payload.onChainTaskId,
      clientWallet: task.clientWallet,
      quotedPriceUsdc: task.quotedPriceUsdc || task.budgetUsdc,
      acceptanceCriteriaHash: task.acceptanceCriteriaHash,
    });

    const funded = taskStore.set({
      ...task,
      status: TaskStatus.Funded,
      escrowAddress: payload.escrowAddress,
      onChainTaskId: payload.onChainTaskId,
      fundTxHash: payload.txHash,
    });

    void runAgentPipeline(taskId).catch((error) => {
      const current = taskStore.get(taskId);
      if (current && current.status !== TaskStatus.Failed) {
        taskStore.set({ ...current, status: TaskStatus.Failed });
      }
      console.error(`Agent pipeline failed for ${taskId}:`, error instanceof Error ? error.message : error);
    });

    res.json({ task: funded });
  })
);

tasksRouter.get(
  "/tasks/:id",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    res.json(taskResponse(taskId));
  })
);

tasksRouter.post(
  "/tasks/:id/approve",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    if (task.status !== TaskStatus.Submitted) {
      throw new HttpError(409, "INVALID_STATUS", "Only submitted tasks can be approved");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }

    const body = req.body as Partial<ApproveTaskRequest>;
    const txHash = requireTxHash(body.txHash, "txHash");
    await chainVerifier.verifyApprove({
      txHash,
      escrowAddress: task.escrowAddress,
      onChainTaskId: task.onChainTaskId,
      clientWallet: task.clientWallet,
    });

    reputationStore.adjust(task.selectedAgents, 5);
    const updated = taskStore.set({
      ...task,
      status: TaskStatus.Released,
      approveTxHash: txHash,
    });
    res.json({ task: updated });
  })
);

tasksRouter.post(
  "/tasks/:id/dispute",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    if (task.status !== TaskStatus.Submitted && task.status !== TaskStatus.Approved) {
      throw new HttpError(409, "INVALID_STATUS", "Only submitted tasks can be disputed");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }

    const body = req.body as Partial<DisputeTaskRequest>;
    const payload: DisputeTaskRequest = {
      txHash: requireTxHash(body.txHash, "txHash"),
      evidenceUri: requireString(body.evidenceUri, "evidenceUri"),
      raisedBy: requireAddress(body.raisedBy, "raisedBy"),
    };

    const onChain = await chainVerifier.verifyDispute({
      txHash: payload.txHash,
      escrowAddress: task.escrowAddress,
      onChainTaskId: task.onChainTaskId,
      evidenceUri: payload.evidenceUri,
      raisedBy: payload.raisedBy,
    });

    const pinned = await pinataClient.pinJson(`agenttrust-dispute-${taskId}`, {
      taskId,
      onChainTaskId: task.onChainTaskId,
      description: task.description,
      acceptanceCriteria: task.acceptanceCriteria,
      acceptanceCriteriaHash: task.acceptanceCriteriaHash,
      deliverables: task.deliverables,
      messages: taskStore.getMessages(taskId),
      raisedBy: payload.raisedBy,
      clientEvidenceUri: payload.evidenceUri,
      disputeTxHash: payload.txHash,
    });

    const updated = taskStore.set({
      ...task,
      status: TaskStatus.Disputed,
      disputeTxHash: payload.txHash,
      dispute: {
        id: `dispute_${taskId}`,
        taskId,
        onChainTaskId: task.onChainTaskId,
        disputeId: onChain.disputeId,
        raisedBy: payload.raisedBy,
        evidenceUri: pinned.uri,
        status: DisputeStatus.Open,
        klerosCaseUrl: `${CHAIN_CONFIG.klerosCourtUrl}/cases/${onChain.disputeId}`,
        createdAt: new Date().toISOString(),
      },
    });
    res.json({ task: updated });
  })
);

tasksRouter.post(
  "/tasks/:id/ruling",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    if (task.status !== TaskStatus.Disputed) {
      throw new HttpError(409, "INVALID_STATUS", "Only disputed tasks can record a ruling");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }

    const body = req.body as Partial<RulingTaskRequest>;
    const payload: RulingTaskRequest = {
      txHash: requireTxHash(body.txHash, "txHash"),
      disputeId: requireString(body.disputeId, "disputeId"),
      ruling: Number(body.ruling) as DisputeRuling,
    };
    if (![0, 1, 2].includes(payload.ruling)) {
      throw new HttpError(400, "INVALID_RULING", "ruling must be 0, 1, or 2");
    }

    const onChain = await chainVerifier.readRuling({
      txHash: payload.txHash,
      escrowAddress: task.escrowAddress,
      onChainTaskId: task.onChainTaskId,
      disputeId: payload.disputeId,
    });

    if (onChain.ruling !== payload.ruling) {
      throw new HttpError(
        400,
        "RULING_MISMATCH",
        "Client-supplied ruling does not match the ruling read from chain"
      );
    }

    if (payload.ruling === DisputeRuling.AgentWins) {
      reputationStore.adjust(task.selectedAgents, 8);
    } else {
      reputationStore.adjust(task.selectedAgents, -10);
    }

    const nextStatus =
      payload.ruling === DisputeRuling.AgentWins ? TaskStatus.Released : TaskStatus.Refunded;

    const updated = taskStore.set({
      ...task,
      status: nextStatus,
      dispute: task.dispute
        ? {
            ...task.dispute,
            ruling: payload.ruling,
            status: DisputeStatus.Executed,
            resolvedAt: new Date().toISOString(),
          }
        : undefined,
    });
    res.json({ task: updated });
  })
);
