import { useQueries, useQuery } from "@tanstack/react-query";
import { useConfig, type Config } from "wagmi";
import { multicall, readContract } from "wagmi/actions";
import type { Address, AgentProfile, Hex, TaskRecord } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus } from "@shared/types";
import { api, ApiRequestError } from "../api/client";
import { ESCROW_ABI, ESCROW_ADDRESS } from "../config/escrow";
import {
  hasDispute,
  readEscrowEvents,
  sameAddress,
  toEscrowTask,
  type EscrowTask,
  type RawEscrowTask,
} from "../lib/escrowTask";
import { listAgents } from "./api";

export const AGENTS_KEY = "developerAgents";

const escrow = {
  chainId: CHAIN_CONFIG.chainId,
  address: ESCROW_ADDRESS,
  abi: ESCROW_ABI,
} as const;

export interface JobAgent {
  id: string;
  name: string;
  /** The agent's price in this job. The escrow does not pay it to the agent's own wallet. */
  priceUsdc: string;
}

export interface Job {
  task: EscrowTask;
  /** True when the escrow pays the connected wallet for this job. */
  isPaidToWallet: boolean;
  /** Null when this backend has no matching record for the job. */
  agents: JobAgent[] | null;
  description?: string;
  txHash?: Hex;
}

/** Every task in the escrow, newest first. */
async function readAllTasks(config: Config): Promise<EscrowTask[]> {
  // Task IDs start at 1, so nextTaskId - 1 is the newest task.
  const nextTaskId = (await readContract(config, {
    ...escrow,
    functionName: "nextTaskId",
  })) as bigint;
  const tasks = (await multicall(config, {
    chainId: CHAIN_CONFIG.chainId,
    // One failed read must be an error, or the totals would be wrong.
    allowFailure: false,
    contracts: Array.from({ length: Number(nextTaskId) - 1 }, (_, index) => ({
      ...escrow,
      functionName: "getTask",
      args: [BigInt(index + 1)],
    })),
  })) as unknown as RawEscrowTask[];
  return tasks.map(toEscrowTask).reverse();
}

/** The backend task ID inside the preview link that the client saved in the escrow. */
function backendTaskId(task: EscrowTask): string | undefined {
  return task.metadataUri.match(/\/preview\/(task_[a-zA-Z0-9-]+)\/?$/)?.[1];
}

/** The backend record, or null if this backend does not have it or it is for another job. */
async function readRecord(task: EscrowTask): Promise<TaskRecord | null> {
  const id = backendTaskId(task);
  if (!id) return null;
  try {
    const record = (await api.getTask(id)).task;
    // Anyone can write any link into the escrow, so the record must point back to this job.
    const isSameJob =
      record.onChainTaskId === task.id && sameAddress(record.escrowAddress, ESCROW_ADDRESS);
    return isSameJob ? record : null;
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === "TASK_NOT_FOUND") return null;
    throw error;
  }
}

function jobAgents(record: TaskRecord, listed: AgentProfile[]): JobAgent[] {
  const agents = new Map<string, JobAgent>();
  for (const { assignedAgent: id, priceUsdc } of record.subtasks) {
    // The quote counts each agent once, even with two subtasks.
    if (agents.has(id)) continue;
    agents.set(id, { id, priceUsdc, name: listed.find((agent) => agent.id === id)?.name ?? id });
  }
  return [...agents.values()];
}

/** Jobs and agents for one wallet, from the escrow and the backend. */
export function useDeveloperData(wallet: Address) {
  const config = useConfig();
  const tasks = useQuery({
    queryKey: ["escrowTasks"],
    queryFn: () => readAllTasks(config),
    refetchInterval: 15_000,
    retry: 1,
  });
  const agentList = useQuery({ queryKey: [AGENTS_KEY], queryFn: listAgents, retry: 1 });
  const transactions = useQuery({
    queryKey: ["escrowTransactions", tasks.data?.map((task) => task.status).join()],
    enabled: !!tasks.data,
    retry: 1,
    queryFn: async () =>
      new Map(
        (await readEscrowEvents(config)).map((event) => [String(event.args.taskId), event.txHash])
      ),
  });
  const records = useQueries({
    queries: (tasks.data ?? []).map((task) => ({
      queryKey: ["jobRecord", task.id, task.status],
      queryFn: () => readRecord(task),
      staleTime: 60_000,
      retry: 1,
    })),
  });

  const listed = agentList.data ?? [];
  const myAgents = listed.filter(
    (agent) => !!agent.endpointUrl && sameAddress(agent.walletAddress, wallet)
  );
  const all = (tasks.data ?? []).map((task, index): Job => {
    const record = records[index]?.data;
    return {
      task,
      isPaidToWallet: sameAddress(task.agent, wallet),
      agents: record ? jobAgents(record, listed) : null,
      description: record?.description,
      txHash:
        transactions.data?.get(task.id) ??
        record?.approveTxHash ??
        record?.disputeTxHash ??
        record?.fundTxHash,
    };
  });

  return {
    wallet,
    tasks,
    agentList,
    myAgents,
    /** Every job in the escrow. */
    allJobs: all,
    /** Jobs that pay this wallet, and jobs that used one of its agents. */
    jobs: all.filter(
      (job) =>
        job.isPaidToWallet ||
        job.agents?.some((agent) => myAgents.some((mine) => mine.id === agent.id))
    ),
    isLinking: records.some((record) => record.isPending),
    /** Jobs in the whole escrow that could not be matched to agents. */
    unmatchedCount: records.filter((record) => !record.isPending && !record.data).length,
    linkError: records.find((record) => record.error)?.error ?? null,
  };
}

export type DeveloperData = ReturnType<typeof useDeveloperData>;

const IN_ESCROW = [EscrowTaskStatus.Funded, EscrowTaskStatus.Submitted, EscrowTaskStatus.Disputed];

export const isPaid = ({ task }: Job) => task.status === EscrowTaskStatus.Released;
export const isRefunded = ({ task }: Job) => task.status === EscrowTaskStatus.Refunded;
export const isInEscrow = ({ task }: Job) => IN_ESCROW.includes(task.status);
export const isDisputed = ({ task }: Job) => hasDispute(task);
export const isOpenDispute = ({ task }: Job) => task.status === EscrowTaskStatus.Disputed;

export function agentPrice(job: Job, agentId: string): string {
  return job.agents?.find((agent) => agent.id === agentId)?.priceUsdc ?? "0";
}

export function sumUsdc(amounts: string[]): string {
  return amounts.reduce((sum, amount) => sum + BigInt(amount), 0n).toString();
}
