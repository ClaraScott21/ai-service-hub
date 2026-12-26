import { useQuery } from "@tanstack/react-query";
import { TaskStatus } from "@shared/types";
import { api, ApiRequestError } from "../../api/client";
import { isWaitingForRefund } from "../lib/deadline";

const LIVE_STATUSES = [
  TaskStatus.Funded,
  TaskStatus.Running,
  TaskStatus.Submitted,
  TaskStatus.Disputed,
];

export const taskQueryKey = (taskId: string | null) => ["task", taskId] as const;

/** Loads a saved task from the backend, so it is still there after a page refresh. */
export function useTask(taskId: string | null) {
  return useQuery({
    queryKey: taskQueryKey(taskId),
    queryFn: async () => (await api.getTask(taskId!)).task,
    enabled: taskId !== null,
    // The status can change without this page: agents work, and the backend follows the escrow.
    // Loading a late or failed task also makes the backend try the refund again.
    refetchInterval: ({ state }) =>
      state.data && (LIVE_STATUSES.includes(state.data.status) || isWaitingForRefund(state.data))
        ? 5_000
        : false,
    retry: (count, error) =>
      count < 1 && !(error instanceof ApiRequestError && error.code === "TASK_NOT_FOUND"),
  });
}
