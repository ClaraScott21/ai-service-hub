import {
  EscrowTaskStatus,
  TaskStatus,
  type Hex,
  type TaskRecord,
} from "../../../shared/types";
import { chainVerifier } from "./chain";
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

export async function syncTaskFromChain(task: TaskRecord): Promise<TaskRecord> {
  if (!task.escrowAddress || !task.onChainTaskId) {
    return task;
  }

  let onChain;
  try {
    onChain = await chainVerifier.readTask(task.escrowAddress, task.onChainTaskId);
  } catch {
    return task;
  }

  let current = task;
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
    onChain.status === EscrowTaskStatus.Released
  ) {
    current = markTaskReleased(current);
  }

  return current;
}
