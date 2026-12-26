import fs from "fs";
import {
  createPublicClient,
  createWalletClient,
  decodeEventLog,
  http,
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
}

export interface ApproveVerificationInput {
  txHash: Hex;
  escrowAddress: Address;
  onChainTaskId: string;
  clientWallet: Address;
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

export interface ChainVerifier {
  verifyCreateTask(input: CreateTaskVerificationInput): Promise<OnChainTask>;
  verifyApprove(input: ApproveVerificationInput): Promise<OnChainTask>;
  verifyDispute(input: DisputeVerificationInput): Promise<OnChainTask>;
  readRuling(input: RulingReadInput): Promise<OnChainTask>;
  submitWorkIfConfigured(input: {
    escrowAddress: Address;
    onChainTaskId: string;
    deliverableUri: string;
  }): Promise<Hex | null>;
}

let overrideVerifier: ChainVerifier | null = null;

export function setChainVerifierForTests(verifier: ChainVerifier | null): void {
  overrideVerifier = verifier;
}

export function loadEscrowArtifact(): EscrowArtifact {
  if (!fs.existsSync(SHARED_ABI_PATH)) {
    throw new HttpError(
      503,
      "ESCROW_ABI_MISSING",
      "shared/abi/AgentTrustEscrow.json is missing. Member 1 must deploy and write the ABI first."
    );
  }

  const parsed = JSON.parse(fs.readFileSync(SHARED_ABI_PATH, "utf8")) as unknown;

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

function publicClient() {
  return createPublicClient({
    chain: arbitrumSepolia,
    transport: http(getRpcUrl()),
  });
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

function assertEscrowAddress(escrowAddress: Address, receipt: TransactionReceipt): void {
  const artifact = loadEscrowArtifact();
  const expected = artifact.address || getEscrowAddressFromEnv();
  if (expected && !addressesEqual(expected, escrowAddress)) {
    throw new HttpError(
      400,
      "ESCROW_ADDRESS_MISMATCH",
      "escrowAddress does not match the deployed AgentTrustEscrow address"
    );
  }
  if (receipt.to && !addressesEqual(receipt.to, escrowAddress)) {
    throw new HttpError(
      400,
      "TX_ESCROW_MISMATCH",
      "Transaction was not sent to the supplied escrowAddress"
    );
  }
}

function findEvent(
  receipt: TransactionReceipt,
  abi: Abi,
  eventName: string
): Record<string, unknown> | undefined {
  for (const log of receipt.logs) {
    try {
      const decoded = decodeEventLog({ abi, data: log.data, topics: log.topics });
      if (decoded.eventName === eventName) {
        return decoded.args as unknown as Record<string, unknown>;
      }
    } catch {
      // Ignore logs from other contracts.
    }
  }
  return undefined;
}

const liveVerifier: ChainVerifier = {
  async verifyCreateTask(input) {
    if (overrideVerifier) return overrideVerifier.verifyCreateTask(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);

    const created = findEvent(receipt, artifact.abi, "TaskCreated");
    if (!created) {
      throw new HttpError(400, "CREATE_EVENT_MISSING", "Receipt does not contain a TaskCreated event");
    }

    const eventTaskId = String(created.taskId);
    if (eventTaskId !== String(input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "onChainTaskId does not match TaskCreated");
    }

    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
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

    const approved = findEvent(receipt, artifact.abi, "WorkApproved");
    if (!approved) {
      throw new HttpError(400, "APPROVE_EVENT_MISSING", "Receipt does not contain a WorkApproved event");
    }
    if (String(approved.taskId) !== String(input.onChainTaskId)) {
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

  async verifyDispute(input) {
    if (overrideVerifier) return overrideVerifier.verifyDispute(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);

    const raised = findEvent(receipt, artifact.abi, "DisputeRaised");
    if (!raised) {
      throw new HttpError(400, "DISPUTE_EVENT_MISSING", "Receipt does not contain a DisputeRaised event");
    }
    if (String(raised.taskId) !== String(input.onChainTaskId)) {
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
    const receipt = await requireSuccessfulReceipt(input.txHash);
    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (onChain.disputeId !== String(input.disputeId)) {
      throw new HttpError(400, "DISPUTE_ID_MISMATCH", "disputeId does not match the on-chain task");
    }
    if (
      onChain.status !== EscrowTaskStatus.Released &&
      onChain.status !== EscrowTaskStatus.Refunded
    ) {
      throw new HttpError(
        400,
        "RULING_NOT_EXECUTED",
        "On-chain task is not Released or Refunded. A simulated ruling is not enough."
      );
    }
    if (receipt.to && !addressesEqual(receipt.to, CHAIN_CONFIG.kleros.klerosCore) && !addressesEqual(receipt.to, input.escrowAddress)) {
      // Ruling execution may be included in a KlerosCore tx that calls escrow.rule.
      // Receipt success plus on-chain task state is the source of truth.
    }
    return onChain;
  },

  async submitWorkIfConfigured(input) {
    if (overrideVerifier) return overrideVerifier.submitWorkIfConfigured(input);
    const key = getAgentPrivateKey();
    if (!key) return null;

    const artifact = loadEscrowArtifact();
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
    const hash = await wallet.writeContract({
      address: input.escrowAddress,
      abi: artifact.abi,
      functionName: "submitWork",
      args: [BigInt(input.onChainTaskId), input.deliverableUri],
    });
    const receipt = await publicClient().waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") {
      throw new HttpError(502, "SUBMIT_WORK_FAILED", "submitWork transaction failed");
    }
    return hash;
  },
};

export const chainVerifier: ChainVerifier = {
  verifyCreateTask(input) {
    return (overrideVerifier || liveVerifier).verifyCreateTask(input);
  },
  verifyApprove(input) {
    return (overrideVerifier || liveVerifier).verifyApprove(input);
  },
  verifyDispute(input) {
    return (overrideVerifier || liveVerifier).verifyDispute(input);
  },
  readRuling(input) {
    return (overrideVerifier || liveVerifier).readRuling(input);
  },
  submitWorkIfConfigured(input) {
    return (overrideVerifier || liveVerifier).submitWorkIfConfigured(input);
  },
};

export function getRpcUrlFromChain(): string {
  return getRpcUrl();
}
