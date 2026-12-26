import { useQuery } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import { multicall, readContract } from "wagmi/actions";
import type { Address, OnChainTask } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";
import { ESCROW_ABI, ESCROW_ADDRESS } from "../config/escrow";

/** The getTask struct as viem returns it. */
type RawTask = Omit<OnChainTask, "id" | "amount" | "disputeId" | "ruling"> & {
  id: bigint;
  amount: bigint;
  disputeId: bigint;
  ruling: bigint;
};

const escrow = {
  chainId: CHAIN_CONFIG.chainId,
  address: ESCROW_ADDRESS,
  abi: ESCROW_ABI,
} as const;

/** Reads every escrow task from the blockchain and keeps the ones for this agent wallet. */
export function useAgentJobs(agent: Address | undefined) {
  const config = useConfig();

  return useQuery({
    queryKey: ["agentJobs", agent],
    enabled: !!agent,
    refetchInterval: 15_000,
    retry: 1,
    queryFn: async (): Promise<OnChainTask[]> => {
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
      })) as unknown as RawTask[];

      return tasks
        .filter((task) => task.agent.toLowerCase() === agent!.toLowerCase())
        .map((task) => ({
          ...task,
          id: task.id.toString(),
          amount: task.amount.toString(),
          disputeId: task.disputeId.toString(),
          ruling: Number(task.ruling),
        }))
        .reverse();
    },
  });
}
