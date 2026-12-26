import { useQuery } from "@tanstack/react-query";
import { api, ApiRequestError } from "../api/client";

export const taskQueryKey = (taskId: string | null) => ["task", taskId] as const;

/** Loads a saved task from the backend, so it is still there after a page refresh. */
export function useTask(taskId: string | null) {
  return useQuery({
    queryKey: taskQueryKey(taskId),
    queryFn: async () => (await api.getTask(taskId!)).task,
    enabled: taskId !== null,
    retry: (count, error) =>
      count < 1 && !(error instanceof ApiRequestError && error.code === "TASK_NOT_FOUND"),
  });
}
