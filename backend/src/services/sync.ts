import {
  CHAIN_CONFIG,
  DisputeRuling,
  DisputeStatus,
  EscrowTaskStatus,
  TaskStatus,
  type Hex,
  type TaskRecord,
} from "../../../shared/types";
import { chainVerifier } from "./chain";
import { markTaskRefunded, settleDelivery } from "./delivery";
import { reputationStore } from "../store/reputation";
import { taskStore } from "../store/memory";

const RELEASE_REPUTATION = 5;

function deliverablesVerified(task: TaskRecord): boolean {
  return task.deliverables.length > 0 && task.deliverables.every((item) => item.verified);
}

export function markTaskReleased(task: TaskRecord, txHash?: Hex): TaskRecord {
  if (task.status === TaskStatus.Released) {
    if (txHash && task.approveTxHash !== txHash) {
      return taskStore.set({ ...task, approveTxHash: txHash });
    }
    return task;
  }

  reputationStore.adjust(task.selectedAgents, RELEASE_REPUTATION);
  return taskStore.set({
    ...task,
    status: TaskStatus.Released,
    approveTxHash: txHash || task.approveTxHash,
  });
}

function markTaskDisputed(task: TaskRecord, onChain: {
  disputeId: string;
  disputedBy: TaskRecord["clientWallet"];
  evidenceUri: string;
}): TaskRecord {
  if (task.status === TaskStatus.Disputed && task.dispute) {
    return task;
  }
  return taskStore.set({
    ...task,
    status: TaskStatus.Disputed,
    dispute: task.dispute ?? {
      id: `dispute_${task.id}`,
      taskId: task.id,
      onChainTaskId: task.onChainTaskId,
      disputeId: onChain.disputeId,
      raisedBy: onChain.disputedBy,
      evidenceUri: onChain.evidenceUri,
      status: DisputeStatus.Open,
      klerosCaseUrl: `${CHAIN_CONFIG.klerosCourtUrl}/#/cases/${onChain.disputeId}`,
      createdAt: new Date().toISOString(),
    },
  });
}

function markTaskRuled(
  task: TaskRecord,
  onChain: { status: EscrowTaskStatus; ruling: number }
): TaskRecord {
  const nextStatus =
    onChain.status === EscrowTaskStatus.Released ? TaskStatus.Released : TaskStatus.Refunded;
  let current = task;
  if (nextStatus === TaskStatus.Released) {
    current = markTaskReleased(current);
  } else if (current.status !== TaskStatus.Refunded) {
    current = taskStore.set({ ...current, status: TaskStatus.Refunded });
  }
  if (!current.dispute) return current;
  return taskStore.set({
    ...current,
    dispute: {
      ...current.dispute,
      ruling: onChain.ruling as DisputeRuling,
      status: DisputeStatus.Executed,
      resolvedAt: current.dispute.resolvedAt || new Date().toISOString(),
    },
  });
}

export async function syncTaskFromChain(loaded: TaskRecord): Promise<TaskRecord> {
  if (!loaded.escrowAddress || !loaded.onChainTaskId) {
    return loaded;
  }
  // The host may not run timers, so every load checks the deadline first.
  const task = (await settleDelivery(loaded.id)) ?? loaded;

  let onChain;
  try {
    onChain = await chainVerifier.readTask(loaded.escrowAddress, loaded.onChainTaskId);
  } catch {
    return task;
  }

  // A refund without a dispute is refundFailedTask or refundIfUndelivered, not a ruling.
  if (onChain.status === EscrowTaskStatus.Refunded && BigInt(onChain.disputedBy) === 0n && !task.dispute) {
    return markTaskRefunded(task);
  }

  // Read again: the pipeline can save progress while the request above waits.
  let current = taskStore.get(task.id) ?? task;
  const submittedOnChain =
    onChain.status === EscrowTaskStatus.Submitted ||
    onChain.status === EscrowTaskStatus.Disputed ||
    onChain.status === EscrowTaskStatus.Released ||
    onChain.status === EscrowTaskStatus.Refunded;

  if (
    (current.status === TaskStatus.Running || current.status === TaskStatus.Funded) &&
    deliverablesVerified(current) &&
    submittedOnChain
  ) {
    current = taskStore.set({ ...current, status: TaskStatus.Submitted });
  }

  if (
    (current.status === TaskStatus.Submitted || current.status === TaskStatus.Approved) &&
    onChain.status === EscrowTaskStatus.Disputed
  ) {
    current = markTaskDisputed(current, onChain);
  }

  if (
    (current.status === TaskStatus.Submitted || current.status === TaskStatus.Approved) &&
    onChain.status === EscrowTaskStatus.Released
  ) {
    current = markTaskReleased(current);
  }

  if (
    current.status === TaskStatus.Disputed &&
    (onChain.status === EscrowTaskStatus.Released || onChain.status === EscrowTaskStatus.Refunded)
  ) {
    current = markTaskRuled(current, onChain);
  }

  return current;
}
