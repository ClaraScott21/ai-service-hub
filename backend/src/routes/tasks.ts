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
import { confirmFundedRateLimit, planRateLimit } from "../middleware/planRateLimit";
import { parsePlanRequest, planTask } from "../orchestrator";
import { verifyClientPlanSignature } from "../services/clientAuth";
import { chainVerifier } from "../services/chain";
import { pinataClient } from "../services/pinata";
import { flushPersistence } from "../persist";
import { issueTaskAccessToken, requireTaskAccess } from "../taskAccess";
import { scheduleDeadline, startDeadline } from "../services/delivery";
import { markTaskReleased, syncTaskFromChain } from "../services/sync";
import { reputationStore } from "../store/reputation";
import { taskStore } from "../store/memory";
import {
  jsonObject,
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

function taskResponse(taskId: string): GetTaskResponse {
  return {
    task: getTaskOrThrow(taskId),
    messages: taskStore.getMessages(taskId),
  };
}

function sameTxHash(left?: string, right?: string): boolean {
  return Boolean(left && right && left.toLowerCase() === right.toLowerCase());
}

tasksRouter.post(
  "/tasks/plan",
  planRateLimit,
  asyncHandler(async (req, res) => {
    const request = parsePlanRequest(req.body);
    const body = jsonObject(req.body);
    await verifyClientPlanSignature({
      clientWallet: request.clientWallet,
      signature: body.signature,
      timestamp: body.timestamp,
    });
    const task = await planTask(request);
    const accessToken = issueTaskAccessToken(task.id);
    await flushPersistence();
    res.setHeader("X-Task-Access-Token", accessToken);
    res.status(201).json({ task });
  })
);

tasksRouter.post(
  "/tasks/:id/confirm-funded",
  confirmFundedRateLimit,
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    requireTaskAccess(req, taskId);

    const body = jsonObject(req.body) as Partial<ConfirmFundedRequest>;
    const payload: ConfirmFundedRequest = {
      txHash: requireTxHash(body.txHash, "txHash"),
      escrowAddress: requireAddress(body.escrowAddress, "escrowAddress"),
      onChainTaskId: requireString(body.onChainTaskId, "onChainTaskId"),
    };

    const existingByTx = taskStore.findByFundTxHash(payload.txHash);
    if (existingByTx && existingByTx.id !== taskId) {
      throw new HttpError(
        409,
        "FUNDING_TX_ALREADY_USED",
        "This funding transaction hash is already bound to another task"
      );
    }
    const existingByOnChain = taskStore.findByOnChainTaskId(payload.onChainTaskId);
    if (existingByOnChain && existingByOnChain.id !== taskId) {
      throw new HttpError(
        409,
        "ON_CHAIN_TASK_ALREADY_BOUND",
        "This onChainTaskId is already bound to another task"
      );
    }

    if (
      sameTxHash(task.fundTxHash, payload.txHash) &&
      task.onChainTaskId &&
      taskStore.findByOnChainTaskId(payload.onChainTaskId)?.id === taskId
    ) {
      res.json({ task });
      return;
    }

    if (task.status !== TaskStatus.AwaitingFunding && task.status !== TaskStatus.Planned) {
      throw new HttpError(409, "INVALID_STATUS", `Task cannot be funded from status ${task.status}`);
    }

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
      taskId,
    });

    const deliveryDeadline = await startDeadline({ ...task, escrowAddress: payload.escrowAddress });
    // A second request for the same payment can finish while this one waits for the chain.
    const latest = getTaskOrThrow(taskId);
    if (sameTxHash(latest.fundTxHash, payload.txHash)) {
      res.json({ task: latest });
      return;
    }
    const funded = taskStore.set({
      ...latest,
      status: TaskStatus.Funded,
      escrowAddress: payload.escrowAddress,
      onChainTaskId: payload.onChainTaskId,
      fundTxHash: payload.txHash,
      deliveryDeadline,
    });
    scheduleDeadline(funded);

    void runAgentPipeline(taskId).catch((error) => {
      const current = taskStore.get(taskId);
      if (current && current.status !== TaskStatus.Failed && current.status !== TaskStatus.Refunded) {
        taskStore.set({ ...current, status: TaskStatus.Failed });
      }
      console.error(`Agent pipeline failed for ${taskId}:`, error instanceof Error ? error.message : error);
    });

    await flushPersistence();
    res.json({ task: funded });
  })
);

tasksRouter.get(
  "/tasks/:id",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    requireTaskAccess(req, taskId);
    await syncTaskFromChain(task);
    await flushPersistence();
    res.json(taskResponse(taskId));
  })
);

tasksRouter.post(
  "/tasks/:id/approve",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    requireTaskAccess(req, taskId);
    let task = await syncTaskFromChain(getTaskOrThrow(taskId));
    if (task.status === TaskStatus.Released) {
      res.json({ task });
      return;
    }
    if (task.status !== TaskStatus.Submitted) {
      throw new HttpError(409, "INVALID_STATUS", "Only submitted tasks can be approved");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }

    const body = jsonObject(req.body) as Partial<ApproveTaskRequest>;
    const txHash = requireTxHash(body.txHash, "txHash");

    try {
      await chainVerifier.verifyApprove({
        txHash,
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId,
        clientWallet: task.clientWallet,
      });
    } catch (error) {
      if (!(error instanceof HttpError) || error.code !== "APPROVE_EVENT_MISSING") {
        throw error;
      }
      await chainVerifier.verifyTimeoutClaim({
        txHash,
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId,
      });
    }

    const updated = markTaskReleased(task, txHash);
    await flushPersistence();
    res.json({ task: updated });
  })
);

tasksRouter.post(
  "/tasks/:id/dispute",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    requireTaskAccess(req, taskId);
    let task = await syncTaskFromChain(getTaskOrThrow(taskId));
    if (task.status !== TaskStatus.Submitted && task.status !== TaskStatus.Approved) {
      throw new HttpError(409, "INVALID_STATUS", "Only submitted tasks can be disputed");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }

    const body = jsonObject(req.body) as Partial<DisputeTaskRequest>;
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

    let evidenceUri = onChain.evidenceUri || payload.evidenceUri;
    let warning: string | undefined;
    try {
      const pinned = await pinataClient.pinJson(`agenttrust-dispute-${taskId}`, {
        taskId,
        onChainTaskId: task.onChainTaskId,
        acceptanceCriteriaHash: task.acceptanceCriteriaHash,
        deliverables: task.deliverables.map((item) => ({
          type: item.type,
          location: item.location,
          verified: item.verified,
        })),
        raisedBy: payload.raisedBy,
        clientEvidenceUri: payload.evidenceUri,
        disputeTxHash: payload.txHash,
      });
      evidenceUri = pinned.uri;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      warning =
        `On-chain dispute is confirmed, but Pinata pinning failed: ${reason}. ` +
        `Using the verified on-chain evidenceUri ${evidenceUri}.`;
    }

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
        evidenceUri,
        status: DisputeStatus.Open,
        klerosCaseUrl: `${CHAIN_CONFIG.klerosCourtUrl}/#/cases/${onChain.disputeId}`,
        createdAt: new Date().toISOString(),
      },
    });
    await flushPersistence();
    res.json(warning ? { task: updated, warning } : { task: updated });
  })
);

tasksRouter.post(
  "/tasks/:id/ruling",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    requireTaskAccess(req, taskId);
    let task = await syncTaskFromChain(getTaskOrThrow(taskId));
    if (task.status === TaskStatus.Released || task.status === TaskStatus.Refunded) {
      res.json({ task });
      return;
    }
    if (task.status !== TaskStatus.Disputed) {
      throw new HttpError(409, "INVALID_STATUS", "Only disputed tasks can record a ruling");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }

    const body = jsonObject(req.body) as Partial<RulingTaskRequest>;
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
    await flushPersistence();
    res.json({ task: updated });
  })
);
