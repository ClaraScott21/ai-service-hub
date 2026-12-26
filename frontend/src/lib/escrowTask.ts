import { parseEventLogs } from "viem";
import type { Config } from "wagmi";
import type { Address, Hex, OnChainTask, TaskRecord } from "@shared/types";
import { CHAIN_CONFIG, DisputeRuling } from "@shared/types";
import { ESCROW_ABI, ESCROW_ADDRESS } from "../config/escrow";
import { arbitrumClient } from "./sendTx";

/** The getTask struct as viem returns it. */
export type RawEscrowTask = Omit<OnChainTask, "id" | "amount" | "disputeId" | "ruling"> & {
  id: bigint;
  amount: bigint;
  disputeId: bigint;
  ruling: bigint;
  reviewDeadline: bigint;
};

export type EscrowTask = OnChainTask & {
  /** Unix seconds. After this, the agent can claim the payment without approval. */
  reviewDeadline: number;
};

export function toEscrowTask(raw: RawEscrowTask): EscrowTask {
  return {
    ...raw,
    id: raw.id.toString(),
    amount: raw.amount.toString(),
    disputeId: raw.disputeId.toString(),
    ruling: Number(raw.ruling),
    reviewDeadline: Number(raw.reviewDeadline),
  };
}

export async function readEscrowTask(config: Config, task: TaskRecord): Promise<EscrowTask> {
  if (!task.onChainTaskId) throw new Error("This task has no escrow payment yet.");
  if (task.escrowAddress?.toLowerCase() !== ESCROW_ADDRESS.toLowerCase()) {
    throw new Error("This task was paid into a different escrow contract.");
  }
  const raw = await arbitrumClient(config).readContract({
    address: ESCROW_ADDRESS,
    abi: ESCROW_ABI,
    functionName: "getTask",
    args: [BigInt(task.onChainTaskId)],
  });
  return toEscrowTask(raw as RawEscrowTask);
}

export interface EscrowEvent {
  name: string;
  txHash: Hex;
  args: Record<string, unknown>;
}

// The public RPC searches at most 10 million blocks at once (about 4 weeks here).
export const SEARCH_BLOCKS = 9_900_000n;

/** Escrow events, oldest first, for one task or for all tasks. Transaction links use these. */
export async function readEscrowEvents(
  config: Config,
  onChainTaskId?: string
): Promise<EscrowEvent[]> {
  const client = arbitrumClient(config);
  const latest = await client.getBlockNumber({ cacheTime: 0 });
  const logs = await client.getLogs({
    address: ESCROW_ADDRESS,
    fromBlock: latest > SEARCH_BLOCKS ? latest - SEARCH_BLOCKS : 0n,
    toBlock: "latest",
  });
  return parseEventLogs({ abi: ESCROW_ABI, logs })
    .map((log) => {
      const { eventName, args } = log as unknown as {
        eventName: string;
        args: Record<string, unknown>;
      };
      return { name: eventName, txHash: log.transactionHash, args };
    })
    .filter((event) =>
      onChainTaskId === undefined
        ? event.args.taskId !== undefined
        : event.args.taskId === BigInt(onChainTaskId)
    );
}

/** disputedBy is only set by raiseDispute, so this is also true after the ruling. */
export function hasDispute(task: OnChainTask): boolean {
  return BigInt(task.disputedBy) !== 0n;
}

/** The Kleros testnet site needs the "#". Without it, the page is not found. */
export function klerosCaseUrl(disputeId: string): string {
  return `${CHAIN_CONFIG.klerosCourtUrl}/#/cases/${disputeId}`;
}

export function rulingText(ruling: number): string {
  switch (ruling) {
    case DisputeRuling.AgentWins:
      return "Agent wins";
    case DisputeRuling.ClientWins:
      return "Client wins";
    case DisputeRuling.RefuseToArbitrate:
      return "Jurors refused to decide. The client was refunded.";
    default:
      return `Unknown (${ruling})`;
  }
}

export function sameAddress(a: Address | undefined, b: Address | undefined): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}
