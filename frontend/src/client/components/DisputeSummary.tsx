import type { TaskRecord } from "@shared/types";
import { EscrowTaskStatus } from "@shared/types";
import type { EscrowTask } from "../../lib/escrowTask";
import { klerosCaseUrl, rulingText } from "../../lib/escrowTask";
import { useTaskAction } from "../hooks/useTaskAction";
import { confirmDispute } from "../lib/taskActions";
import { ActionStatus } from "./ActionStatus";

/** Dispute status and case link from the escrow, plus a way to finish the backend step. */
export function DisputeSummary({ task, onChain }: { task: TaskRecord; onChain: EscrowTask }) {
  const { progress, isBusy, run } = useTaskAction(task);
  const isOpen = onChain.status === EscrowTaskStatus.Disputed;

  return (
    <div className="space-y-3 text-sm">
      <p className="text-base">
        Dispute status:{" "}
        <span className="font-semibold text-amber-300" role="status">
          {isOpen ? "Open. Waiting for the Kleros ruling." : `Ruled. ${rulingText(onChain.ruling)}`}
        </span>
      </p>
      <p>
        <a
          className="text-cyan-400 underline"
          href={klerosCaseUrl(onChain.disputeId)}
          target="_blank"
          rel="noreferrer"
        >
          Open Kleros case #{onChain.disputeId}
        </a>
      </p>
      {isOpen && !task.dispute ? (
        <div className="space-y-2">
          <p className="text-amber-300">
            The dispute is on the blockchain, but the backend has not saved it. Confirming again
            does not cost anything.
          </p>
          <button
            type="button"
            className="rounded bg-cyan-500 px-4 py-2 font-medium text-slate-950 disabled:opacity-50"
            disabled={isBusy}
            onClick={() => run(confirmDispute)}
          >
            {isBusy ? "Working…" : "Confirm with the backend"}
          </button>
        </div>
      ) : null}
      <ActionStatus progress={progress} />
    </div>
  );
}
