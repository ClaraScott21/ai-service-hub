import type { TaskRecord } from "@shared/types";
import { EscrowTaskStatus, TaskStatus } from "@shared/types";
import { useEscrowTask } from "../hooks/useEscrowTask";
import { useTaskAction } from "../hooks/useTaskAction";
import { useWallet } from "../../hooks/useWallet";
import { hasDispute, sameAddress } from "../../lib/escrowTask";
import { formatUsdcPrice } from "../../lib/format";
import { paymentErrorText } from "../../lib/payment";
import { approveWork } from "../lib/taskActions";
import { ActionStatus } from "./ActionStatus";
import { DisputeSummary } from "./DisputeSummary";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ExplorerLink } from "../../components/ExplorerLink";

/** Approve or dispute. The escrow, not the backend, decides which one is possible. */
export function ReviewPanel({
  task,
  onOpenDispute,
}: {
  task: TaskRecord;
  onOpenDispute: () => void;
}) {
  const wallet = useWallet();
  const { onChain: query, txHashOf } = useEscrowTask(task);
  const { progress, isBusy, run } = useTaskAction(task);
  const onChain = query.data;

  if (!task.onChainTaskId) {
    return <p className="text-sm text-slate-400">This task is not paid yet.</p>;
  }
  const readError = query.error ? (
    <ErrorMessage>{`Could not read the escrow. ${paymentErrorText(query.error)}`}</ErrorMessage>
  ) : null;
  if (!onChain) {
    return readError ?? <p className="text-sm text-slate-400">Reading the escrow…</p>;
  }
  if (hasDispute(onChain)) return <DisputeSummary task={task} onChain={onChain} />;

  if (onChain.status === EscrowTaskStatus.Released) {
    const approveTx = txHashOf("WorkApproved");
    const claimTx = txHashOf("TimeoutClaimed");
    const txHash = approveTx ?? claimTx;
    return (
      <div className="space-y-2 text-sm">
        <p className="text-emerald-300">
          {claimTx
            ? "The review time ended, so the agent claimed the payment."
            : "The work was approved."}{" "}
          {formatUsdcPrice(onChain.amount)} was paid to the agent.
        </p>
        {txHash ? (
          <p>
            Transaction: <ExplorerLink path={`tx/${txHash}`}>{txHash}</ExplorerLink>
          </p>
        ) : null}
        {task.status !== TaskStatus.Released ? (
          <p className="text-amber-300">Waiting for the backend to save this…</p>
        ) : null}
        {progress.step || progress.error ? <ActionStatus progress={progress} /> : null}
      </div>
    );
  }

  if (onChain.status !== EscrowTaskStatus.Submitted || task.status !== TaskStatus.Submitted) {
    return (
      <div className="space-y-2">
        {readError}
        <p className="text-sm text-slate-400">
          You can approve or dispute after the agent wallet submits the work on-chain.
        </p>
      </div>
    );
  }

  let blockedReason: string | null = null;
  if (!wallet.address) blockedReason = "Connect the client wallet to approve this work.";
  else if (!sameAddress(wallet.address, onChain.client))
    blockedReason = "Connect the client wallet that paid for this task.";
  else if (!wallet.isCorrectChain) blockedReason = "Switch your wallet to Arbitrum Sepolia.";
  const isDisabled = isBusy || blockedReason !== null;

  return (
    <div className="space-y-5">
      {readError}
      <p className="text-sm text-amber-300">
        Review before {new Date(onChain.reviewDeadline * 1000).toLocaleString()}. After that, the
        agent can claim the payment without your approval.
      </p>
      {blockedReason ? <p className="text-sm text-slate-300">{blockedReason}</p> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded border border-slate-800 bg-slate-950 p-4">
          <h4 className="font-medium">Approve the work</h4>
          <p className="text-sm text-slate-400">
            This pays {formatUsdcPrice(onChain.amount)} to the agent. You cannot undo it.
          </p>
          <button
            type="button"
            className="rounded bg-emerald-400 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
            disabled={isDisabled}
            onClick={() => run(approveWork)}
          >
            Approve and pay
          </button>
        </div>
        <div className="space-y-3 rounded border border-slate-800 bg-slate-950 p-4">
          <h4 className="font-medium">Raise a dispute</h4>
          <p className="text-sm text-slate-400">
            Kleros jurors decide who gets the USDC. Open Dispute Proof to submit one evidence link
            and pay the Kleros fee in a single wallet confirmation.
          </p>
          <button
            type="button"
            className="rounded bg-amber-400 px-4 py-2 text-sm font-medium text-slate-950"
            onClick={onOpenDispute}
          >
            Raise a dispute
          </button>
        </div>
      </div>
      <ActionStatus progress={progress} />
    </div>
  );
}
