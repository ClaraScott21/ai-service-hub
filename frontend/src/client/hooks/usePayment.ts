import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { TaskRecord } from "@shared/types";
import {
  payForTask,
  paymentErrorText,
  readSavedCreateTx,
  type PaymentProgress,
} from "../../lib/payment";
import { taskQueryKey } from "./useTask";

const PAYMENT_KEY = ["payment"] as const;

/** True while any payment runs, even if the client opens another page. */
export function useIsPaying(): boolean {
  return useIsMutating({ mutationKey: PAYMENT_KEY }) > 0;
}

export function usePayment(task: TaskRecord) {
  const config = useConfig();
  const queryClient = useQueryClient();
  const isPaying = useIsPaying();
  const progressKey = [...PAYMENT_KEY, task.id];

  // Kept in the query cache so progress and errors survive a page change.
  const { data: progress } = useQuery<PaymentProgress & { error?: string }>({
    queryKey: progressKey,
    queryFn: () => ({ step: null, createTx: readSavedCreateTx(task.id) }),
    initialData: () => ({ step: null, createTx: readSavedCreateTx(task.id) }),
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const update = (change: Partial<PaymentProgress & { error?: string }>) =>
    queryClient.setQueryData<PaymentProgress & { error?: string }>(progressKey, (old) => ({
      step: null,
      ...old,
      ...change,
    }));

  const mutation = useMutation({
    mutationKey: PAYMENT_KEY,
    // Without this, react-query silently waits when the browser is offline.
    networkMode: "always",
    mutationFn: async (isFinalListAccepted: boolean) => {
      update({ error: undefined });
      try {
        const funded = await payForTask({
          config,
          task,
          isFinalListAccepted,
          onProgress: update,
        });
        queryClient.setQueryData(taskQueryKey(task.id), funded);
      } catch (error) {
        update({ error: paymentErrorText(error) });
      } finally {
        update({ step: null });
      }
    },
  });

  return {
    progress,
    isPaying,
    pay: (isFinalListAccepted: boolean) => {
      // Reads the live count, so a fast double click cannot start two payments.
      if (queryClient.isMutating({ mutationKey: PAYMENT_KEY }) > 0) return;
      mutation.mutate(isFinalListAccepted);
    },
  };
}
