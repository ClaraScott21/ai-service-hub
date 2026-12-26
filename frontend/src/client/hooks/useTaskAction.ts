import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { TaskRecord } from "@shared/types";
import { paymentErrorText } from "../../lib/payment";
import type { ActionContext, ActionProgress, ActionResult } from "../lib/taskActions";
import { ESCROW_TASK_KEY } from "./useEscrowTask";
import { taskQueryKey } from "./useTask";

const ACTION_KEY = ["taskAction"] as const;
const IDLE: ActionProgress = { step: null };

/** Runs one approve or dispute action at a time. Progress survives a page change. */
export function useTaskAction(task: TaskRecord) {
  const config = useConfig();
  const queryClient = useQueryClient();
  const isBusy = useIsMutating({ mutationKey: ACTION_KEY }) > 0;
  const progressKey = [...ACTION_KEY, task.id];

  const { data: progress } = useQuery<ActionProgress>({
    queryKey: progressKey,
    queryFn: () => IDLE,
    initialData: IDLE,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const update = (change: Partial<ActionProgress>) =>
    queryClient.setQueryData<ActionProgress>(progressKey, (old) => ({ ...(old ?? IDLE), ...change }));

  const mutation = useMutation({
    mutationKey: ACTION_KEY,
    networkMode: "always",
    mutationFn: async (action: (context: ActionContext) => Promise<ActionResult>) => {
      queryClient.setQueryData<ActionProgress>(progressKey, { step: "checking" });
      try {
        const result = await action({ config, task, onProgress: update });
        queryClient.setQueryData(taskQueryKey(task.id), result.task);
        update({ warning: result.warning, error: result.error });
      } catch (error) {
        update({ error: paymentErrorText(error) });
      } finally {
        // The transaction may be mined even if a later step failed.
        await queryClient.invalidateQueries({ queryKey: [ESCROW_TASK_KEY, task.onChainTaskId] });
        update({ step: null });
      }
    },
  });

  return {
    progress,
    isBusy,
    run: (action: (context: ActionContext) => Promise<ActionResult>) => {
      // Reads the live count, so a fast double click cannot send twice.
      if (queryClient.isMutating({ mutationKey: ACTION_KEY }) > 0) return;
      mutation.mutate(action);
    },
  };
}
