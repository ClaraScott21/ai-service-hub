import fs from "fs";
import {
  createPublicClient,
  createWalletClient,
  decodeEventLog,
  http,
  toFunctionSelector,
  TransactionNotFoundError,
  TransactionReceiptNotFoundError,
  type Abi,
  type Hex,
  type TransactionReceipt,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arbitrumSepolia } from "viem/chains";
import {
  CHAIN_CONFIG,
  EscrowTaskStatus,
  type Address,
  type OnChainTask,
} from "../../../shared/types";
import bundledEscrowArtifact from "../../../shared/abi/AgentTrustEscrow.json";
import {
  getAgentPrivateKey,
  getEscrowAddressFromEnv,
  getRpcUrl,
  SHARED_ABI_PATH,
} from "../config";
import { HttpError } from "../errors";
import { addressesEqual } from "../validation";

export interface EscrowArtifact {
  address?: Address;
  abi: Abi;
}

export interface CreateTaskVerificationInput {
  txHash: Hex;
  escrowAddress: Address;
  onChainTaskId: string;
  clientWallet: Address;
  quotedPriceUsdc: string;
  acceptanceCriteriaHash: Hex;
  taskId: string;
}

export function metadataUriBindsTask(metadataUri: string, taskId: string): boolean {
  const uri = metadataUri.trim();
  if (!uri || !taskId) return false;
  return uri.includes(`/preview/${taskId}/`) || uri.endsWith(`/preview/${taskId}`);
}

export interface ApproveVerificationInput {
  txHash: Hex;
  escrowAddress: Address;
  onChainTaskId: string;
  clientWallet: Address;
}

export interface TimeoutClaimVerificationInput {
  txHash: Hex;
  escrowAddress: Address;
  onChainTaskId: string;
}

export interface DisputeVerificationInput {
  txHash: Hex;
  escrowAddress: Address;
  onChainTaskId: string;
  evidenceUri: string;
  raisedBy: Address;
}

export interface RulingReadInput {
  txHash: Hex;
  escrowAddress: Address;
  onChainTaskId: string;
  disputeId: string;
}

export interface ReceiptLogLike {
  address: Address;
  data: Hex;
  topics: readonly Hex[] | Hex[];
}

export interface RulingReceiptLike {
  status: string;
  to: Address | null;
  logs: ReceiptLogLike[];
}

export interface ChainVerifier {
  verifyCreateTask(input: CreateTaskVerificationInput): Promise<OnChainTask>;
  verifyApprove(input: ApproveVerificationInput): Promise<OnChainTask>;
  verifyTimeoutClaim(input: TimeoutClaimVerificationInput): Promise<OnChainTask>;
  verifyDispute(input: DisputeVerificationInput): Promise<OnChainTask>;
  readRuling(input: RulingReadInput): Promise<OnChainTask>;
  readTask(escrowAddress: Address, onChainTaskId: string): Promise<OnChainTask>;
  submitWorkIfConfigured(input: {
    escrowAddress: Address;
    onChainTaskId: string;
    deliverableUri: string;
  }): Promise<Hex | null>;
  /** True when the deployed escrow, not only the source code, has refundFailedTask. */
  supportsRefund(escrowAddress: Address): Promise<boolean>;
  /** Sends refundFailedTask and does not wait. Null when AGENT_PRIVATE_KEY is not set. */
  sendRefundIfConfigured(input: {
    escrowAddress: Address;
    onChainTaskId: string;
  }): Promise<Hex | null>;
  waitForRefund(txHash: Hex): Promise<TxState>;
  refundTxState(txHash: Hex): Promise<TxState>;
}

/** "missing" means that the network does not know this transaction. */
export type TxState = "success" | "reverted" | "pending" | "missing";

let overrideVerifier: ChainVerifier | null = null;

export function setChainVerifierForTests(verifier: ChainVerifier | null): void {
  overrideVerifier = verifier;
}

function parseEscrowArtifact(parsed: unknown): EscrowArtifact {
  if (Array.isArray(parsed)) {
    return { abi: parsed as Abi };
  }
  if (!parsed || typeof parsed !== "object" || !("abi" in parsed) || !Array.isArray((parsed as { abi: unknown }).abi)) {
    throw new HttpError(503, "ESCROW_ABI_INVALID", "AgentTrustEscrow.json does not contain an ABI");
  }
  const artifact = parsed as { abi: Abi; address?: string };
  return {
    abi: artifact.abi,
    address: artifact.address as Address | undefined,
  };
}

export function loadEscrowArtifact(): EscrowArtifact {
  // Hosted/serverless deploys often omit the shared ABI file from disk.
  // Prefer a local file when present so a redeploy can override without a rebuild.
  if (fs.existsSync(SHARED_ABI_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(SHARED_ABI_PATH, "utf8")) as unknown;
    return parseEscrowArtifact(parsed);
  }

  return parseEscrowArtifact(bundledEscrowArtifact);
}

function publicClient() {
  return createPublicClient({
    chain: arbitrumSepolia,
    transport: http(getRpcUrl()),
  });
}

/** Keep submitWork above Arbitrum Sepolia base-fee ticks during the live demo. */
export function bufferedMaxFeePerGas(baseFeePerGas: bigint, estimatedMaxFeePerGas: bigint): bigint {
  const doubledBase = baseFeePerGas * 2n;
  const doubledEstimate = estimatedMaxFeePerGas * 2n;
  return doubledEstimate > doubledBase ? doubledEstimate : doubledBase;
}

async function submitWorkFees(client: ReturnType<typeof publicClient>): Promise<{
  maxFeePerGas: bigint;
  maxPriorityFeePerGas: bigint;
}> {
  const [block, estimatedFees, maxPriorityFeePerGas] = await Promise.all([
    client.getBlock({ blockTag: "latest" }),
    client.estimateFeesPerGas().catch(() => null),
    client.estimateMaxPriorityFeePerGas().catch(() => 0n),
  ]);
  const baseFeePerGas = block.baseFeePerGas ?? 0n;
  const estimatedMaxFeePerGas = estimatedFees?.maxFeePerGas ?? baseFeePerGas + maxPriorityFeePerGas;
  const maxFeePerGas = bufferedMaxFeePerGas(baseFeePerGas, estimatedMaxFeePerGas);
  return {
    maxFeePerGas: maxFeePerGas > 0n ? maxFeePerGas : estimatedMaxFeePerGas || 1n,
    maxPriorityFeePerGas:
      maxPriorityFeePerGas > maxFeePerGas && maxFeePerGas > 0n ? maxFeePerGas : maxPriorityFeePerGas,
  };
}

async function requireSuccessfulReceipt(txHash: Hex): Promise<TransactionReceipt> {
  const client = publicClient();
  const chainId = await client.getChainId();
  if (chainId !== CHAIN_CONFIG.chainId) {
    throw new HttpError(
      502,
      "WRONG_CHAIN",
      `RPC chainId ${chainId} does not match Arbitrum Sepolia ${CHAIN_CONFIG.chainId}`
    );
  }

  let receipt: TransactionReceipt;
  try {
    receipt = await client.getTransactionReceipt({ hash: txHash });
  } catch {
    throw new HttpError(400, "TX_NOT_FOUND", `Transaction ${txHash} was not found on Arbitrum Sepolia`);
  }

  if (receipt.status !== "success") {
    throw new HttpError(400, "TX_FAILED", `Transaction ${txHash} failed on-chain`);
  }
  return receipt;
}

function parseOnChainTask(raw: unknown): OnChainTask {
  const task = raw as {
    id: bigint;
    client: Address;
    agent: Address;
    amount: bigint;
    acceptanceCriteriaHash: Hex;
    metadataUri: string;
    deliverableUri: string;
    evidenceUri: string;
    status: number;
    disputeId: bigint;
    ruling: bigint;
    disputedBy: Address;
  };

  return {
    id: task.id.toString(),
    client: task.client,
    agent: task.agent,
    amount: task.amount.toString(),
    acceptanceCriteriaHash: task.acceptanceCriteriaHash,
    metadataUri: task.metadataUri,
    deliverableUri: task.deliverableUri,
    evidenceUri: task.evidenceUri,
    status: Number(task.status) as EscrowTaskStatus,
    disputeId: task.disputeId.toString(),
    ruling: Number(task.ruling),
    disputedBy: task.disputedBy,
  };
}

async function readOnChainTask(escrowAddress: Address, onChainTaskId: string): Promise<OnChainTask> {
  const artifact = loadEscrowArtifact();
  const client = publicClient();
  try {
    const raw = await client.readContract({
      address: escrowAddress,
      abi: artifact.abi,
      functionName: "getTask",
      args: [BigInt(onChainTaskId)],
    });
    return parseOnChainTask(raw);
  } catch (error) {
    throw new HttpError(400, "ONCHAIN_TASK_NOT_FOUND", `Could not read escrow task ${onChainTaskId}`, {
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

function expectedEscrowAddress(): Address | undefined {
  const artifact = loadEscrowArtifact();
  return artifact.address || (getEscrowAddressFromEnv() as Address);
}

function assertConfiguredEscrowAddress(escrowAddress: Address): void {
  const expected = expectedEscrowAddress();
  if (expected && !addressesEqual(expected, escrowAddress)) {
    throw new HttpError(
      400,
      "ESCROW_ADDRESS_MISMATCH",
      "escrowAddress does not match the deployed AgentTrustEscrow address"
    );
  }
}

function assertEscrowAddress(escrowAddress: Address, receipt: TransactionReceipt): void {
  assertConfiguredEscrowAddress(escrowAddress);
  if (receipt.to && !addressesEqual(receipt.to, escrowAddress)) {
    throw new HttpError(
      400,
      "TX_ESCROW_MISMATCH",
      "Transaction was not sent to the supplied escrowAddress"
    );
  }
}

export function findEscrowEvent(
  receipt: { logs: ReceiptLogLike[] },
  abi: Abi,
  eventName: string,
  escrowAddress: Address
): Record<string, unknown> | undefined {
  for (const log of receipt.logs) {
    if (!addressesEqual(log.address, escrowAddress)) {
      continue;
    }
    try {
      const decoded = decodeEventLog({
        abi,
        data: log.data,
        topics: log.topics as [Hex, ...Hex[]],
      });
      if (decoded.eventName === eventName) {
        return decoded.args as unknown as Record<string, unknown>;
      }
    } catch {
      // Ignore logs that do not match this ABI.
    }
  }
  return undefined;
}

function sameId(left: unknown, right: unknown): boolean {
  try {
    return BigInt(String(left)) === BigInt(String(right));
  } catch {
    return String(left) === String(right);
  }
}

export function assertRulingReceipt(input: {
  receipt: RulingReceiptLike;
  abi: Abi;
  escrowAddress: Address;
  onChainTaskId: string;
  disputeId: string;
  onChain: OnChainTask;
}): void {
  if (input.receipt.status !== "success") {
    throw new HttpError(400, "TX_FAILED", "Ruling transaction failed on-chain");
  }

  const resolved = findEscrowEvent(
    input.receipt,
    input.abi,
    "DisputeResolved",
    input.escrowAddress
  );
  const rulingEvent = findEscrowEvent(input.receipt, input.abi, "Ruling", input.escrowAddress);

  if (!resolved && !rulingEvent) {
    throw new HttpError(
      400,
      "RULING_EVENT_MISSING",
      "Receipt does not contain a DisputeResolved or Ruling event from the deployed AgentTrustEscrow"
    );
  }

  if (resolved) {
    if (!sameId(resolved.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "DisputeResolved taskId does not match onChainTaskId");
    }
    if (!sameId(resolved.disputeId, input.disputeId)) {
      throw new HttpError(400, "DISPUTE_ID_MISMATCH", "DisputeResolved disputeId does not match the task");
    }
    if (Number(resolved.ruling) !== input.onChain.ruling) {
      throw new HttpError(400, "RULING_MISMATCH", "DisputeResolved ruling does not match on-chain getTask state");
    }
  }

  if (rulingEvent) {
    if (!sameId(rulingEvent._disputeID, input.disputeId)) {
      throw new HttpError(400, "DISPUTE_ID_MISMATCH", "Ruling disputeId does not match the task");
    }
    if (Number(rulingEvent._ruling) !== input.onChain.ruling) {
      throw new HttpError(400, "RULING_MISMATCH", "Ruling event does not match on-chain getTask state");
    }
  }

  if (!sameId(input.onChain.id, input.onChainTaskId)) {
    throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "getTask id does not match onChainTaskId");
  }
  if (!sameId(input.onChain.disputeId, input.disputeId)) {
    throw new HttpError(400, "DISPUTE_ID_MISMATCH", "disputeId does not match the on-chain task");
  }
  if (
    input.onChain.status !== EscrowTaskStatus.Released &&
    input.onChain.status !== EscrowTaskStatus.Refunded
  ) {
    throw new HttpError(
      400,
      "RULING_NOT_EXECUTED",
      "On-chain task is not Released or Refunded. A simulated ruling is not enough."
    );
  }
}

async function sendAsAgent(
  escrowAddress: Address,
  functionName: "submitWork" | "refundFailedTask",
  args: readonly unknown[]
): Promise<Hex | null> {
  const key = getAgentPrivateKey();
  if (!key) return null;

  const account = privateKeyToAccount(key);
  if (!addressesEqual(account.address, CHAIN_CONFIG.demoWallets.agent)) {
    throw new HttpError(
      500,
      "AGENT_KEY_MISMATCH",
      "AGENT_PRIVATE_KEY does not match the Agent Demo wallet"
    );
  }
  const wallet = createWalletClient({
    account,
    chain: arbitrumSepolia,
    transport: http(getRpcUrl()),
  });
  const fees = await submitWorkFees(publicClient());
  return wallet.writeContract({
    address: escrowAddress,
    abi: loadEscrowArtifact().abi,
    functionName,
    args,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
}

const liveVerifier: ChainVerifier = {
  async verifyCreateTask(input) {
    if (overrideVerifier) return overrideVerifier.verifyCreateTask(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);

    const created = findEscrowEvent(receipt, artifact.abi, "TaskCreated", input.escrowAddress);
    if (!created) {
      throw new HttpError(400, "CREATE_EVENT_MISSING", "Receipt does not contain a TaskCreated event");
    }

    const eventTaskId = String(created.taskId);
    if (!sameId(eventTaskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "onChainTaskId does not match TaskCreated");
    }
    if (!metadataUriBindsTask(String(created.metadataUri || ""), input.taskId)) {
      throw new HttpError(
        400,
        "METADATA_URI_MISMATCH",
        "On-chain metadataUri does not match this planned task"
      );
    }

    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (!metadataUriBindsTask(onChain.metadataUri, input.taskId)) {
      throw new HttpError(
        400,
        "METADATA_URI_MISMATCH",
        "On-chain metadataUri does not match this planned task"
      );
    }
    if (!addressesEqual(onChain.client, input.clientWallet)) {
      throw new HttpError(400, "CLIENT_MISMATCH", "On-chain client does not match the planned task");
    }
    if (!addressesEqual(onChain.agent, CHAIN_CONFIG.demoWallets.agent)) {
      throw new HttpError(400, "AGENT_MISMATCH", "On-chain agent is not the Agent Demo wallet");
    }
    if (onChain.amount !== input.quotedPriceUsdc) {
      throw new HttpError(400, "AMOUNT_MISMATCH", "On-chain USDC amount does not match the quote");
    }
    if (onChain.acceptanceCriteriaHash.toLowerCase() !== input.acceptanceCriteriaHash.toLowerCase()) {
      throw new HttpError(
        400,
        "CRITERIA_HASH_MISMATCH",
        "On-chain acceptanceCriteriaHash does not match the planned hash"
      );
    }
    if (onChain.status !== EscrowTaskStatus.Funded) {
      throw new HttpError(400, "NOT_FUNDED", "On-chain task is not in Funded status");
    }
    return onChain;
  },

  async verifyApprove(input) {
    if (overrideVerifier) return overrideVerifier.verifyApprove(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);

    const approved = findEscrowEvent(receipt, artifact.abi, "WorkApproved", input.escrowAddress);
    if (!approved) {
      throw new HttpError(400, "APPROVE_EVENT_MISSING", "Receipt does not contain a WorkApproved event");
    }
    if (!sameId(approved.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "approve tx does not match onChainTaskId");
    }

    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (!addressesEqual(onChain.client, input.clientWallet)) {
      throw new HttpError(400, "CLIENT_MISMATCH", "On-chain client does not match the task");
    }
    if (onChain.status !== EscrowTaskStatus.Released) {
      throw new HttpError(400, "NOT_RELEASED", "On-chain task is not Released after approveWork");
    }
    return onChain;
  },

  async verifyTimeoutClaim(input) {
    if (overrideVerifier) return overrideVerifier.verifyTimeoutClaim(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);

    const claimed = findEscrowEvent(receipt, artifact.abi, "TimeoutClaimed", input.escrowAddress);
    if (!claimed) {
      throw new HttpError(
        400,
        "TIMEOUT_EVENT_MISSING",
        "Receipt does not contain a TimeoutClaimed event"
      );
    }
    if (!sameId(claimed.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "claimAfterTimeout tx does not match onChainTaskId");
    }

    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (onChain.status !== EscrowTaskStatus.Released) {
      throw new HttpError(400, "NOT_RELEASED", "On-chain task is not Released after claimAfterTimeout");
    }
    return onChain;
  },

  async verifyDispute(input) {
    if (overrideVerifier) return overrideVerifier.verifyDispute(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);

    const raised = findEscrowEvent(receipt, artifact.abi, "DisputeRaised", input.escrowAddress);
    if (!raised) {
      throw new HttpError(400, "DISPUTE_EVENT_MISSING", "Receipt does not contain a DisputeRaised event");
    }
    if (!sameId(raised.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "dispute tx does not match onChainTaskId");
    }
    if (!addressesEqual(String(raised.raisedBy), input.raisedBy)) {
      throw new HttpError(400, "RAISED_BY_MISMATCH", "raisedBy does not match the DisputeRaised event");
    }

    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (onChain.status !== EscrowTaskStatus.Disputed) {
      throw new HttpError(400, "NOT_DISPUTED", "On-chain task is not Disputed after raiseDispute");
    }
    if (onChain.evidenceUri !== input.evidenceUri) {
      throw new HttpError(400, "EVIDENCE_MISMATCH", "evidenceUri does not match the on-chain task");
    }
    return onChain;
  },

  async readRuling(input) {
    if (overrideVerifier) return overrideVerifier.readRuling(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertConfiguredEscrowAddress(input.escrowAddress);

    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    assertRulingReceipt({
      receipt: {
        status: receipt.status,
        to: receipt.to,
        logs: receipt.logs.map((log) => ({
          address: log.address,
          data: log.data,
          topics: log.topics,
        })),
      },
      abi: artifact.abi,
      escrowAddress: input.escrowAddress,
      onChainTaskId: input.onChainTaskId,
      disputeId: input.disputeId,
      onChain,
    });
    return onChain;
  },

  async readTask(escrowAddress, onChainTaskId) {
    if (overrideVerifier) return overrideVerifier.readTask(escrowAddress, onChainTaskId);
    assertConfiguredEscrowAddress(escrowAddress);
    return readOnChainTask(escrowAddress, onChainTaskId);
  },

  async submitWorkIfConfigured(input) {
    if (overrideVerifier) return overrideVerifier.submitWorkIfConfigured(input);
    const hash = await sendAsAgent(input.escrowAddress, "submitWork", [
      BigInt(input.onChainTaskId),
      input.deliverableUri,
    ]);
    if (!hash) return null;
    const receipt = await publicClient().waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") {
      throw new HttpError(502, "SUBMIT_WORK_FAILED", "submitWork transaction failed");
    }
    return hash;
  },

  async supportsRefund(escrowAddress) {
    const { abi } = loadEscrowArtifact();
    if (!abi.some((item) => item.type === "function" && item.name === "refundFailedTask")) {
      return false;
    }
    const code = await publicClient().getCode({ address: escrowAddress });
    return !!code?.includes(toFunctionSelector("refundFailedTask(uint256)").slice(2));
  },

  sendRefundIfConfigured(input) {
    return sendAsAgent(input.escrowAddress, "refundFailedTask", [BigInt(input.onChainTaskId)]);
  },

  async waitForRefund(txHash) {
    try {
      const receipt = await publicClient().waitForTransactionReceipt({ hash: txHash, timeout: 30_000 });
      return receipt.status;
    } catch {
      return "pending";
    }
  },

  async refundTxState(txHash) {
    const client = publicClient();
    try {
      return (await client.getTransactionReceipt({ hash: txHash })).status;
    } catch (error) {
      if (!(error instanceof TransactionReceiptNotFoundError)) throw error;
    }
    try {
      await client.getTransaction({ hash: txHash });
      return "pending";
    } catch (error) {
      if (!(error instanceof TransactionNotFoundError)) throw error;
      return "missing";
    }
  },
};

export const chainVerifier: ChainVerifier = {
  verifyCreateTask(input) {
    return (overrideVerifier || liveVerifier).verifyCreateTask(input);
  },
  verifyApprove(input) {
    return (overrideVerifier || liveVerifier).verifyApprove(input);
  },
  verifyTimeoutClaim(input) {
    return (overrideVerifier || liveVerifier).verifyTimeoutClaim(input);
  },
  verifyDispute(input) {
    return (overrideVerifier || liveVerifier).verifyDispute(input);
  },
  readRuling(input) {
    return (overrideVerifier || liveVerifier).readRuling(input);
  },
  readTask(escrowAddress, onChainTaskId) {
    return (overrideVerifier || liveVerifier).readTask(escrowAddress, onChainTaskId);
  },
  submitWorkIfConfigured(input) {
    return (overrideVerifier || liveVerifier).submitWorkIfConfigured(input);
  },
  supportsRefund(escrowAddress) {
    return (overrideVerifier || liveVerifier).supportsRefund(escrowAddress);
  },
  sendRefundIfConfigured(input) {
    return (overrideVerifier || liveVerifier).sendRefundIfConfigured(input);
  },
  waitForRefund(txHash) {
    return (overrideVerifier || liveVerifier).waitForRefund(txHash);
  },
  refundTxState(txHash) {
    return (overrideVerifier || liveVerifier).refundTxState(txHash);
  },
};

export function getRpcUrlFromChain(): string {
  return getRpcUrl();
}
