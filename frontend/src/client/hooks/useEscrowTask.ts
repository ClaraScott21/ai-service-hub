import { useQuery } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { TaskRecord } from "@shared/types";
import { readEscrowEvents, readEscrowTask } from "../../lib/escrowTask";

export const ESCROW_TASK_KEY = "escrowTask";

/** The escrow's own record of a paid task, and its transactions. */
export function useEscrowTask(task: TaskRecord | undefined) {
  const config = useConfig();
  const id = task?.onChainTaskId;

  const onChain = useQuery({
    queryKey: [ESCROW_TASK_KEY, id, "task"],
    queryFn: () => readEscrowTask(config, task!),
    enabled: !!id,
    refetchInterval: 10_000,
    retry: 1,
  });
  const events = useQuery({
    queryKey: [ESCROW_TASK_KEY, id, "events", onChain.data?.status],
    queryFn: () => readEscrowEvents(config, id!),
    enabled: !!onChain.data,
    refetchInterval: 30_000,
    retry: 1,
  });

  return {
    onChain,
    txHashOf: (eventName: string) =>
      events.data?.find((event) => event.name === eventName)?.txHash,
  };
}
