import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { TaskRecord } from "@shared/types";
import { EscrowTaskStatus, TaskStatus } from "@shared/types";
import { api } from "../../api/client";
import type { EscrowTask } from "../../lib/escrowTask";
import { klerosCaseUrl, rulingText } from "../../lib/escrowTask";
import { useEscrowTask } from "../hooks/useEscrowTask";
import { useTaskAction } from "../hooks/useTaskAction";
import { taskQueryKey } from "../hooks/useTask";
import { confirmDispute } from "../lib/taskActions";
import { Badge, LINK, Notice, PRIMARY_BUTTON } from "../../components/ui";
import { ActionStatus } from "./ActionStatus";
import { ExplorerLink } from "../../components/ExplorerLink";

/** Dispute status and case link from the escrow, plus a way to finish the backend step. */
export function DisputeSummary({ task, onChain }: { task: TaskRecord; onChain: EscrowTask }) {
  const { progress, isBusy, run } = useTaskAction(task);
  const { txHashOf } = useEscrowTask(task);
  const queryClient = useQueryClient();
  const recordedRuling = useRef<string | null>(null);
  const isOpen = onChain.status === EscrowTaskStatus.Disputed;
  const raisedTx = txHashOf("DisputeRaised");
  const ruledTx = txHashOf("DisputeResolved");
  const statusProgress =
    raisedTx && progress.txHash === raisedTx ? { ...progress, txHash: undefined } : progress;

  useEffect(() => {
    if (isOpen || !ruledTx || task.status !== TaskStatus.Disputed) return;
    if (recordedRuling.current === ruledTx) return;
    recordedRuling.current = ruledTx;
    void api
      .recordRuling(task.id, {
        txHash: ruledTx,
        disputeId: onChain.disputeId,
        ruling: onChain.ruling,
      })
      .then((result) => {
        queryClient.setQueryData(taskQueryKey(task.id), result.task);
      })
      .catch(() => {
        recordedRuling.current = null;
      });
  }, [isOpen, onChain.disputeId, onChain.ruling, queryClient, ruledTx, task.id, task.status]);

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-3 text-base" role="status">
        <Badge tone={isOpen ? "warning" : "neutral"}>{isOpen ? "Dispute open" : "Dispute ruled"}</Badge>
        <span className="font-medium text-slate-100">
          {isOpen ? "Waiting for the Kleros ruling." : rulingText(onChain.ruling)}
        </span>
      </div>
      <p>
        <a
          className={LINK}
          href={klerosCaseUrl(onChain.disputeId)}
          target="_blank"
          rel="noreferrer"
        >
          Open Kleros case #{onChain.disputeId}
        </a>
      </p>
      {raisedTx ? (
        <p>
          Dispute transaction: <ExplorerLink path={`tx/${raisedTx}`}>{raisedTx}</ExplorerLink>
        </p>
      ) : null}
      {isOpen && !task.dispute && !(isBusy && progress.confirmation) ? (
        <div className="space-y-3">
          <Notice tone="warning">
            The dispute is on the blockchain, but the backend has not saved it. Confirming again
            does not cost anything.
          </Notice>
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={isBusy}
            onClick={() => run(confirmDispute)}
          >
            {isBusy ? "Working…" : "Confirm with the backend"}
          </button>
        </div>
      ) : null}
      {progress.confirmation ? null : <ActionStatus progress={statusProgress} />}
    </div>
  );
}
