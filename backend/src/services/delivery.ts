import { EscrowTaskStatus, TaskStatus, type Hex, type TaskRecord } from "../../../shared/types";
import { recordMessage } from "../agents/messages";
import { HttpError } from "../errors";
import { flushPersistence } from "../persist";
import { taskStore } from "../store/memory";
import { reputationStore } from "../store/reputation";
import { chainVerifier } from "./chain";

export const DELIVERY_MINUTES = [10, 30, 60] as const;
export const DEFAULT_DELIVERY_MINUTES = 30;
type DeliveryMinutes = (typeof DELIVERY_MINUTES)[number];

/** The task has passed its deadline or was already given up, so its pipeline must stop. */
export class DeliveryClosedError extends Error {
  constructor() {
    super("The delivery deadline has passed, or this task was already closed.");
    this.name = "DeliveryClosedError";
  }
}

export function parseDeliveryMinutes(value: unknown): DeliveryMinutes {
  if (value === undefined || value === null) return DEFAULT_DELIVERY_MINUTES;
  const minutes = DELIVERY_MINUTES.find((item) => item === value);
  if (!minutes) {
    throw new HttpError(400, "INVALID_DEADLINE", "deliveryMinutes must be 10, 30, or 60");
  }
  return minutes;
}

/**
 * The deadline starts when the payment is confirmed. It stays off when the escrow has no
 * refundFailedTask: a late task would then be neither submitted nor refunded, and its USDC
 * would be locked forever.
 */
export async function startDeadline(task: TaskRecord): Promise<string | undefined> {
  if (!task.deliveryMinutes || !task.escrowAddress) return undefined;
  const canRefund = await chainVerifier.supportsRefund(task.escrowAddress).catch(() => false);
  if (!canRefund) return undefined;
  return new Date(Date.now() + task.deliveryMinutes * 60_000).toISOString();
}

export function isPastDeadline(task: TaskRecord): boolean {
  return !!task.deliveryDeadline && Date.now() >= Date.parse(task.deliveryDeadline);
}

export function isGivenUp(task: TaskRecord): boolean {
  return task.status === TaskStatus.Failed || task.status === TaskStatus.Refunded;
}

/** For the pipeline: throws when it must not change or submit this task any more. */
export function assertDeliveryOpen(taskId: string): void {
  const task = taskStore.get(taskId);
  if (task?.deliveryDeadline && (isGivenUp(task) || isPastDeadline(task))) {
    throw new DeliveryClosedError();
  }
}

const locks = new Map<string, Promise<unknown>>();

/** One at a time for each task, so this process never sends submitWork and a refund together. */
function withTaskLock<T>(taskId: string, work: () => Promise<T>): Promise<T> {
  const next = (locks.get(taskId) ?? Promise.resolve()).then(work, work);
  locks.set(taskId, next);
  const release = () => {
    if (locks.get(taskId) === next) locks.delete(taskId);
  };
  next.then(release, release);
  return next;
}

/** The only place that sends submitWork. It checks the deadline just before it sends. */
export function submitWorkInTime(
  taskId: string,
  input: Parameters<typeof chainVerifier.submitWorkIfConfigured>[0]
): Promise<Hex | null> {
  return withTaskLock(taskId, async () => {
    assertDeliveryOpen(taskId);
    return chainVerifier.submitWorkIfConfigured(input);
  });
}

function report(taskId: string, action: string, status: string, summary: string, evidence: string[]) {
  const last = taskStore.getMessages(taskId).at(-1);
  // Every page load tries again, so the same problem is written down only once.
  if (last?.action === action && last.evidence?.[0] === evidence[0]) return;
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "client",
    action,
    status,
    summary,
    evidence,
  });
}

/** Call only after the escrow itself says Refunded. */
export function markTaskRefunded(task: TaskRecord): TaskRecord {
  if (task.status === TaskStatus.Refunded) return task;
  return taskStore.set({ ...task, status: TaskStatus.Refunded });
}

async function settle(taskId: string): Promise<void> {
  const task = taskStore.get(taskId);
  if (!task?.deliveryDeadline || !task.escrowAddress || !task.onChainTaskId) return;
  const isOpen = task.status === TaskStatus.Funded || task.status === TaskStatus.Running;
  if (!(isOpen && isPastDeadline(task)) && task.status !== TaskStatus.Failed) return;

  const escrow = { escrowAddress: task.escrowAddress, onChainTaskId: task.onChainTaskId };
  const readStatus = async () =>
    (await chainVerifier.readTask(escrow.escrowAddress, escrow.onChainTaskId)).status;

  /** Saves what the escrow says. True when there is nothing left to refund. */
  const followEscrow = (status: EscrowTaskStatus): boolean => {
    const current = taskStore.get(taskId)!;
    if (status === EscrowTaskStatus.Refunded) markTaskRefunded(current);
    // The work landed on-chain first, for example from another server.
    else if (status !== EscrowTaskStatus.Funded) {
      taskStore.set({ ...current, status: TaskStatus.Submitted, refundTxHash: undefined });
    }
    return status !== EscrowTaskStatus.Funded;
  };

  if (followEscrow(await readStatus())) return;

  if (isOpen) {
    taskStore.set({ ...taskStore.get(taskId)!, status: TaskStatus.Failed });
    reputationStore.adjust(task.selectedAgents, -5);
    report(
      taskId,
      "deadline_passed",
      "failed",
      `The work was not submitted within ${task.deliveryMinutes} minutes, so it will not be submitted any more.`,
      [task.deliveryDeadline]
    );
  }

  let txHash = taskStore.get(taskId)!.refundTxHash;
  if (txHash) {
    const state = await chainVerifier.refundTxState(txHash);
    if (state === "pending") return;
    // Success with a Funded task is only a slow RPC node. The next load reads it again.
    if (state === "success") {
      followEscrow(await readStatus());
      return;
    }
  }

  const sent = await chainVerifier.sendRefundIfConfigured(escrow);
  if (!sent) throw new Error("AGENT_PRIVATE_KEY is missing, so refundFailedTask was not sent.");
  txHash = sent;
  taskStore.set({ ...taskStore.get(taskId)!, refundTxHash: txHash });
  // Saved before waiting, so a server that stops here does not send a second refund.
  await flushPersistence();

  const state = await chainVerifier.waitForRefund(txHash);
  if (state === "pending") return;
  if (state !== "success") throw new Error(`The refund transaction ${txHash} failed on-chain.`);
  if (followEscrow(await readStatus()) && taskStore.get(taskId)!.status === TaskStatus.Refunded) {
    report(
      taskId,
      "refund_failed_task",
      "completed",
      "The work was not delivered, so the agent returned the USDC to the client on-chain.",
      [txHash]
    );
  }
}

/**
 * Refunds a funded task that is late or failed. Safe to call at any time and more than once:
 * the escrow pays a refund only once, and only while the task is Funded. It never throws, so a
 * problem here does not hide the task. The next load of the task tries again.
 */
export async function settleDelivery(taskId: string): Promise<TaskRecord | undefined> {
  await withTaskLock(taskId, async () => {
    try {
      await settle(taskId);
    } catch (error) {
      const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
      console.error(`Refund for ${taskId} is not finished:`, reason);
      if (taskStore.get(taskId)?.status === TaskStatus.Failed) {
        report(
          taskId,
          "refund_pending",
          "pending",
          "The refund to the client has not succeeded yet. The backend tries again when the task is loaded.",
          [reason]
        );
      }
    }
  });
  return taskStore.get(taskId);
}

/** Extra help for hosts that stay awake. Loading the task checks the deadline too. */
export function scheduleDeadline(task: TaskRecord): void {
  if (!task.deliveryDeadline) return;
  const delay = Math.max(0, Date.parse(task.deliveryDeadline) - Date.now()) + 1_000;
  const timer = setTimeout(() => {
    void settleDelivery(task.id).then(flushPersistence);
  }, delay);
  timer.unref();
}
