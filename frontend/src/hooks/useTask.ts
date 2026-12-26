import { useQuery } from "@tanstack/react-query";
import { TaskStatus } from "@shared/types";
import { api, ApiRequestError } from "../api/client";
import { useWallet } from "./useWallet";

export const taskQueryKey = (taskId: string | null) => ["task", taskId] as const;

/** Loads a saved task from the backend, so it is still there after a page refresh. */
export function useTask(taskId: string | null) {
  const wallet = useWallet();
  return useQuery({
    queryKey: [...taskQueryKey(taskId), wallet.address ?? null],
    queryFn: async () => (await api.getTask(taskId!, wallet.address!)).task,
    enabled: taskId !== null && Boolean(wallet.address),
    // Agents start after payment, so keep the shown status fresh while they work.
    refetchInterval: ({ state }) =>
      state.data?.status === TaskStatus.Funded || state.data?.status === TaskStatus.Running
        ? 5_000
        : false,
    retry: (count, error) =>
      count < 1 && !(error instanceof ApiRequestError && error.code === "TASK_NOT_FOUND"),
  });
}
