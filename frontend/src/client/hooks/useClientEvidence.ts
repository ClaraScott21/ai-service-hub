import { useQuery } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { TaskRecord } from "@shared/types";
import type { EscrowTask } from "../../lib/escrowTask";
import { findEvidenceTx } from "../../lib/evidence";
import { REASON_TITLE } from "../lib/disputeReason";
import { ESCROW_TASK_KEY } from "./useEscrowTask";

/** The client's evidence transaction for a dispute, or null when there is none yet. */
export function useClientEvidence(task: TaskRecord, onChain: EscrowTask, isEnabled: boolean) {
  const config = useConfig();
  return useQuery({
    // Under the escrow key, so it is read again after each action.
    queryKey: [ESCROW_TASK_KEY, task.onChainTaskId, "clientEvidence"],
    queryFn: () => findEvidenceTx(config, onChain.client, onChain.id, REASON_TITLE),
    enabled: isEnabled,
    refetchInterval: ({ state }) => (state.data ? false : 15_000),
    retry: 1,
  });
}
