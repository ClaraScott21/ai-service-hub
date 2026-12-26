import { formatEther, parseEventLogs, type TransactionReceipt } from "viem";
import type { Config } from "wagmi";
import { getAccount } from "wagmi/actions";
import type { DisputeTaskRequest, DisputeTaskResponse, Hex, TaskRecord } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus, TaskStatus } from "@shared/types";
import { api, ApiRequestError } from "../../api/client";
import { ESCROW_ABI, ESCROW_ADDRESS } from "../../config/escrow";
import { readEscrowEvents, readEscrowTask, sameAddress } from "../../lib/escrowTask";
import {
  evidenceLinkProblem,
  findEvidenceTx,
  submitEvidence,
  type EvidenceInput,
} from "../../lib/evidence";
import { paymentErrorText } from "../../lib/payment";
import { arbitrumClient, sendTx } from "../../lib/sendTx";
import { readEvidenceTx, saveEvidenceTx } from "./disputeReason";

export type ActionStep = "checking" | "wallet" | "network" | "backend";

export interface ActionProgress {
  step: ActionStep | null;
  txHash?: Hex;
  error?: string;
  warning?: string;
  /** Which of the two wallet confirmations of a dispute this is. */
  confirmation?: 1 | 2;
}

export interface ActionContext {
  config: Config;
  task: TaskRecord;
  onProgress: (change: Partial<ActionProgress>) => void;
}

export interface ActionResult {
  task: TaskRecord;
  warning?: string;
  /** A later part failed. The task still has the changes from the part that worked. */
  error?: string;
}

/** Live Kleros fee in wei. */
export async function readArbitrationCost(config: Config): Promise<bigint> {
  return (await arbitrumClient(config).readContract({
    address: ESCROW_ADDRESS,
    abi: ESCROW_ABI,
    functionName: "getArbitrationCost",
  })) as bigint;
}

async function requireReviewable({ config, task }: ActionContext) {
  const account = getAccount(config);
  if (!sameAddress(account.address, task.clientWallet)) {
    throw new Error("Connect the client wallet that paid for this task.");
  }
  if (account.chainId !== CHAIN_CONFIG.chainId) {
    throw new Error("Switch your wallet to Arbitrum Sepolia first.");
  }
  const onChain = await readEscrowTask(config, task);
  if (onChain.status !== EscrowTaskStatus.Submitted) {
    throw new Error("The escrow does not show this task as submitted, so nothing was sent.");
  }
  return onChain;
}

function hasEvent(receipt: TransactionReceipt, eventName: string, onChainTaskId: string): boolean {
  return parseEventLogs({ abi: ESCROW_ABI, eventName, logs: receipt.logs }).some(
    (log) =>
      sameAddress(log.address, ESCROW_ADDRESS) &&
      (log as unknown as { args: { taskId: bigint } }).args.taskId === BigInt(onChainTaskId)
  );
}

const RPC_BEHIND_CODES = ["TX_NOT_FOUND", "NOT_RELEASED", "NOT_DISPUTED"];

/** Sends a mined transaction to the backend. Retries while its RPC is a moment behind. */
async function confirm(
  taskId: string,
  send: () => Promise<ActionResult>,
  isSaved: (task: TaskRecord) => boolean
): Promise<ActionResult> {
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await send();
      if (isSaved(result.task)) return result;
      throw new Error(`The backend still shows the status "${result.task.status}".`);
    } catch (error) {
      // The backend may have saved it even if its answer was lost.
      const saved = await api.getTask(taskId).catch(() => null);
      if (saved && isSaved(saved.task)) return { task: saved.task };
      const isBehind = error instanceof ApiRequestError && RPC_BEHIND_CODES.includes(error.code);
      if (!isBehind || attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

/** approveWork -> POST /approve */
export async function approveWork(context: ActionContext): Promise<ActionResult> {
  const { config, task, onProgress } = context;
  const onChain = await requireReviewable(context);

  onProgress({ step: "wallet" });
  const receipt = await sendTx(
    config,
    {
      account: task.clientWallet,
      address: ESCROW_ADDRESS,
      abi: ESCROW_ABI,
      functionName: "approveWork",
      args: [BigInt(onChain.id)],
    },
    (txHash) => onProgress({ step: "network", txHash })
  );
  if (!hasEvent(receipt, "WorkApproved", onChain.id)) {
    throw new Error("The transaction was cancelled in the wallet. Nothing was approved.");
  }

  onProgress({ step: "backend" });
  return confirm(
    task.id,
    () => api.approveTask(task.id, { txHash: receipt.transactionHash }),
    (saved) => saved.status === TaskStatus.Released
  );
}

function confirmDisputeRequest(task: TaskRecord, request: DisputeTaskRequest) {
  return confirm(
    task.id,
    async () =>
      // The backend adds a warning if it could not save the case file.
      (await api.disputeTask(task.id, request)) as DisputeTaskResponse & { warning?: string },
    (saved) => !!saved.dispute
  );
}

/** raiseDispute with the live Kleros fee -> POST /dispute */
export async function raiseDispute(
  context: ActionContext,
  evidenceLink: string,
  shownFee: bigint
): Promise<ActionResult> {
  const { config, task, onProgress } = context;
  // The backend compares the trimmed text with the escrow, so send exactly that.
  const evidenceUri = evidenceLink.trim();
  const problem = evidenceLinkProblem(evidenceUri);
  if (problem) throw new Error(problem);

  const onChain = await requireReviewable(context);
  const [fee, balance] = await Promise.all([
    readArbitrationCost(config),
    arbitrumClient(config).getBalance({ address: task.clientWallet }),
  ]);
  if (fee > shownFee) {
    throw new Error(`The Kleros fee is now ${formatEther(fee)} ETH. Check it and try again.`);
  }
  if (balance <= fee) {
    throw new Error(`Not enough ETH. You need ${formatEther(fee)} ETH for the fee, plus gas.`);
  }

  onProgress({ step: "wallet" });
  const receipt = await sendTx(
    config,
    {
      account: task.clientWallet,
      address: ESCROW_ADDRESS,
      abi: ESCROW_ABI,
      functionName: "raiseDispute",
      args: [BigInt(onChain.id), evidenceUri],
      value: fee,
    },
    (txHash) => onProgress({ step: "network", txHash })
  );
  if (!hasEvent(receipt, "DisputeRaised", onChain.id)) {
    throw new Error("The transaction was cancelled in the wallet. No dispute was opened.");
  }

  onProgress({ step: "backend" });
  return confirmDisputeRequest(task, {
    txHash: receipt.transactionHash,
    evidenceUri,
    raisedBy: task.clientWallet,
  });
}

/** The second confirmation: saves the reason in the Kleros evidence contract. Raises nothing. */
export async function sendReason(
  { config, task, onProgress }: ActionContext,
  evidence: EvidenceInput
): Promise<ActionResult> {
  onProgress({ confirmation: 2, step: "checking", txHash: undefined });
  const account = getAccount(config);
  if (!sameAddress(account.address, task.clientWallet)) {
    throw new Error("Connect the client wallet that paid for this task.");
  }
  if (account.chainId !== CHAIN_CONFIG.chainId) {
    throw new Error("Switch your wallet to Arbitrum Sepolia first.");
  }
  // Right after raiseDispute, the RPC can be a moment behind.
  let onChain = await readEscrowTask(config, task);
  for (let i = 0; i < 4 && onChain.status === EscrowTaskStatus.Submitted; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    onChain = await readEscrowTask(config, task);
  }

  const latestTask = async () => (await api.getTask(task.id).catch(() => ({ task }))).task;
  // A retry must not send the same reason twice.
  if (await findEvidenceTx(config, task.clientWallet, onChain.id, evidence.name)) {
    return { task: await latestTask() };
  }
  const lastTx = readEvidenceTx(task.id);
  const last = lastTx
    ? await arbitrumClient(config).getTransaction({ hash: lastTx }).catch(() => null)
    : null;
  if (lastTx && last && last.blockNumber === null) {
    onProgress({ txHash: lastTx });
    throw new Error("Your last transaction is still waiting for the network. Try again later.");
  }

  onProgress({ step: "wallet" });
  await submitEvidence(config, task.clientWallet, onChain.id, evidence, (txHash) => {
    saveEvidenceTx(task.id, txHash);
    onProgress({ step: "network", txHash });
  });
  return { task: await latestTask() };
}

/** Both confirmations: raiseDispute with the link, then the reason as Kleros evidence. */
export async function raiseDisputeWithReason(
  context: ActionContext,
  evidence: EvidenceInput,
  shownFee: bigint
): Promise<ActionResult> {
  context.onProgress({ confirmation: 1 });
  const raised = await raiseDispute(context, evidence.fileURI, shownFee);
  try {
    await sendReason({ ...context, task: raised.task }, evidence);
    return raised;
  } catch (error) {
    // The dispute is open, so only the reason is left to send.
    return {
      ...raised,
      error: `Your dispute is open, but your reason was not sent. ${paymentErrorText(error)}`,
    };
  }
}

/** For a dispute that is on-chain but not in the backend. Sends no transaction. */
export async function confirmDispute({
  config,
  task,
  onProgress,
}: ActionContext): Promise<ActionResult> {
  const onChain = await readEscrowTask(config, task);
  const events = await readEscrowEvents(config, onChain.id);
  const raised = events.find((event) => event.name === "DisputeRaised");
  if (!raised) throw new Error("Could not find the dispute transaction on the blockchain.");
  onProgress({ step: "backend", txHash: raised.txHash });
  return confirmDisputeRequest(task, {
    txHash: raised.txHash,
    evidenceUri: onChain.evidenceUri,
    raisedBy: onChain.disputedBy,
  });
}
