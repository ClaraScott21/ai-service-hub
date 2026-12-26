import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, useConfig, type Config } from "wagmi";
import { multicall, readContract, signMessage } from "wagmi/actions";
import type {
  Address,
  AgentJobSummary,
  AgentMessage,
  AgentProfile,
  GetTaskResponse,
  Hex,
  TaskRecord,
} from "@shared/types";
import { buildAgentAuthMessage, CHAIN_CONFIG, EscrowTaskStatus } from "@shared/types";
import { api, ApiRequestError } from "../api/client";
import { readTaskAccessToken } from "../lib/taskAccess";
import { ESCROW_ABI, ESCROW_ADDRESS } from "../config/escrow";
import {
  hasDispute,
  readEscrowEvents,
  sameAddress,
  toEscrowTask,
  type EscrowTask,
  type RawEscrowTask,
} from "../lib/escrowTask";
import { getPrivateAgent, listAgentJobs, listAgents, type AgentAuthHeaders } from "./api";

function isDeveloperAgent(agent: AgentProfile): boolean {
  return agent.id.startsWith("dev_");
}

export const AGENTS_KEY = "developerAgents";
export const PRIVATE_AGENT_KEY = "privateAgent";
const SIGN_KEY = ["signPrivateView"];
/** The backend accepts a signature for 5 minutes. This leaves time for the request. */
const SIGNATURE_LIFETIME_MS = 4.5 * 60 * 1000;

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
  /** The private task record and messages. Only set when this browser has the task's token. */
  record?: TaskRecord;
  messages?: AgentMessage[];
  recordError: Error | null;
  /** When the task was made, from the backend. */
  createdAt?: string;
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
export function backendTaskId(task: EscrowTask): string | undefined {
  return task.metadataUri.match(/\/preview\/(task_[a-zA-Z0-9-]+)\/?$/)?.[1];
}

/** The same job in the backend and in the escrow. Both IDs must match. */
function isSameJob(job: AgentJobSummary, task: EscrowTask): boolean {
  return job.onChainTaskId === task.id && job.taskId === backendTaskId(task);
}

/** The backend record, or null if this backend does not have it or it is for another job. */
async function readRecord(task: EscrowTask): Promise<GetTaskResponse | null> {
  const id = backendTaskId(task);
  if (!id) return null;
  // GET /api/tasks/:id needs the client's access token. Skip the call when this
  // browser never planned the task, so the developer portal does not spam 404s.
  if (!readTaskAccessToken(id)) return null;
  try {
    const response = await api.getTask(id);
    const record = response.task;
    // Anyone can write any link into the escrow, so the record must point back to this job.
    return record.onChainTaskId === task.id && sameAddress(record.escrowAddress, ESCROW_ADDRESS)
      ? response
      : null;
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === "TASK_NOT_FOUND") return null;
    throw error;
  }
}

/** Agents in a job. The jobs endpoint gives the price for the agents that we asked about. */
function jobAgents(
  record: TaskRecord | null | undefined,
  prices: Map<string, string>,
  listed: AgentProfile[]
): JobAgent[] | null {
  if (!record && prices.size === 0) return null;
  const all = new Map(prices);
  for (const { assignedAgent: id, priceUsdc } of record?.subtasks ?? []) {
    if (!all.has(id)) all.set(id, priceUsdc);
  }
  return [...all].map(([id, priceUsdc]) => ({
    id,
    priceUsdc,
    name: listed.find((agent) => agent.id === id)?.name ?? id,
  }));
}

/** Jobs and agents for one wallet, from the escrow and the backend. */
export function useDeveloperData(wallet: Address) {
  const config = useConfig();
  const queryClient = useQueryClient();
  const { status: walletStatus } = useAccount();
  const tasks = useQuery({
    queryKey: ["escrowTasks"],
    queryFn: () => readAllTasks(config),
    refetchInterval: 15_000,
    retry: 1,
  });
  const transactions = useQuery({
    queryKey: ["escrowTransactions", tasks.data?.map((task) => task.status).join()],
    enabled: !!tasks.data,
    retry: 1,
    queryFn: async () =>
      new Map(
        (await readEscrowEvents(config)).map((event) => [String(event.args.taskId), event.txHash])
      ),
  });

  const agentList = useQuery({ queryKey: [AGENTS_KEY], queryFn: listAgents, retry: 1 });
  const listed = agentList.data ?? [];
  const developerAgents = listed.filter(isDeveloperAgent);
  const myAgents = developerAgents.filter((agent) => sameAddress(agent.walletAddress, wallet));
  const isMine = (id: string) => myAgents.some((agent) => agent.id === id);

  const askedIds = myAgents.map((agent) => agent.id);
  // Only holds signatures that the user already gave. It never asks for one.
  const authKey = ["ownerAgentAuth", wallet];
  const { data: auth } = useQuery<Record<string, AgentAuthHeaders>>({
    queryKey: authKey,
    queryFn: () => ({}),
    initialData: {},
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const isSigned = (id: string) =>
    !!auth[id] && Date.now() - auth[id].timestamp < SIGNATURE_LIFETIME_MS;

  /** Opens MetaMask, so call it only from a click. One free signature for each agent. */
  const signing = useMutation({
    mutationKey: SIGN_KEY,
    networkMode: "always",
    retry: false,
    mutationFn: async (ids: string[]) => {
      // A rejected signature throws, so the next request does not open.
      for (const id of ids) {
        const timestamp = Date.now();
        const signature = await signMessage(config, {
          account: wallet,
          message: buildAgentAuthMessage("view", id, timestamp),
        });
        queryClient.setQueryData<Record<string, AgentAuthHeaders>>(authKey, (old) => ({
          ...old,
          [id]: { signature, timestamp },
        }));
      }
    },
  });

  // These send a saved signature to the backend. They stop when it is too old, and keep their data.
  const privateAgents = useQueries({
    queries: askedIds.map((id) => ({
      queryKey: [PRIVATE_AGENT_KEY, id],
      enabled: isSigned(id),
      queryFn: () => getPrivateAgent(id, auth[id]),
      staleTime: 60_000,
      retry: 1,
    })),
  });
  const agentJobs = useQueries({
    queries: askedIds.map((id) => ({
      queryKey: ["agentJobs", id],
      enabled: isSigned(id),
      queryFn: () => listAgentJobs(id, auth[id]),
      refetchInterval: 30_000,
      retry: 1,
    })),
  });
  /** True when this agent's private data was never loaded and needs a signature first. */
  const isHidden = (id: string) => !isSigned(id) && !agentJobs[askedIds.indexOf(id)]?.data;

  const priced = (tasks.data ?? []).map((task) => {
    const prices = new Map<string, string>();
    agentJobs.forEach((query, index) => {
      const job = query.data?.find((item) => isSameJob(item, task));
      if (job) prices.set(askedIds[index], job.priceUsdc);
    });
    return { task, prices, isPaidToWallet: sameAddress(task.agent, wallet) };
  });
  const relevant = priced.filter(({ prices, isPaidToWallet }) => isPaidToWallet || prices.size > 0);

  const records = useQueries({
    queries: relevant.map(({ task }) => ({
      queryKey: ["jobRecord", task.id, task.status],
      queryFn: () => readRecord(task),
      staleTime: 60_000,
      retry: 1,
    })),
  });
  const allJobs = relevant.map(({ task, prices, isPaidToWallet }, index): Job => {
    const record = records[index]?.data?.task;
    const summary = agentJobs.flatMap((query) => query.data ?? []).find((item) => isSameJob(item, task));
    return {
      task,
      isPaidToWallet,
      agents: jobAgents(record, prices, listed),
      record,
      messages: records[index]?.data?.messages,
      recordError: records[index]?.error ?? null,
      createdAt: record?.createdAt ?? summary?.createdAt,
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
    myAgents: myAgents.map((agent) => {
      const endpointUrl = privateAgents[askedIds.indexOf(agent.id)]?.data?.endpointUrl;
      return endpointUrl ? { ...agent, endpointUrl } : agent;
    }),
    signing: {
      isPending: signing.isPending,
      error: signing.error,
      /** After a page refresh, the wallet cannot sign until it has connected again. */
      isWalletReady: walletStatus === "connected",
      isSigned,
      isHidden,
      sign: (ids: string[]) => {
        // Reads the live count, so a fast double click cannot open MetaMask twice.
        if (queryClient.isMutating({ mutationKey: SIGN_KEY }) === 0) signing.mutate(ids);
      },
    },
    /** True when some jobs can be missing because the user has not signed. */
    isWaitingForSignature: askedIds.some(isHidden),
    /** The jobs request for one agent, and its jobs with the escrow's own status. */
    forAgent: (id: string) => {
      const query = agentJobs[askedIds.indexOf(id)];
      const jobs = allJobs.filter(({ task }) =>
        query?.data?.some((item) => isSameJob(item, task))
      );
      return { query, jobs, missingCount: (query?.data?.length ?? 0) - jobs.length };
    },
    /** Jobs that pay this wallet, and jobs that used one of its agents. */
    jobs: allJobs.filter(
      (job) => job.isPaidToWallet || job.agents?.some((agent) => isMine(agent.id))
    ),
    isLoadingAgentJobs:
      // isLoading, not isPending: a request that waits for a signature is not loading.
      agentList.isPending || agentJobs.some((query) => query.isLoading),
    agentJobsError:
      agentList.error ?? agentJobs.find((query) => query.error)?.error ?? null,
    isLoadingRecords: records.some((record) => record.isPending),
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
