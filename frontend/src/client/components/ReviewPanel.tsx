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
import { DisputeForm } from "./DisputeForm";
import { DisputeSummary } from "./DisputeSummary";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ExplorerLink } from "../../components/ExplorerLink";
import { Empty, Loading, Notice, SUCCESS_BUTTON } from "../../components/ui";

/** Approve or dispute. The escrow, not the backend, decides which one is possible. */
export function ReviewPanel({ task }: { task: TaskRecord }) {
  const wallet = useWallet();
  const { onChain: query, txHashOf } = useEscrowTask(task);
  const { progress, isBusy, run } = useTaskAction(task);
  const onChain = query.data;

  if (!task.onChainTaskId) {
    return <Empty>This task is not paid yet.</Empty>;
  }
  const readError = query.error ? (
    <ErrorMessage>{`Could not read the escrow. ${paymentErrorText(query.error)}`}</ErrorMessage>
  ) : null;
  if (!onChain) {
    return readError ?? <Loading>Reading the escrow…</Loading>;
  }
  if (hasDispute(onChain)) return <DisputeSummary task={task} onChain={onChain} />;

  if (onChain.status === EscrowTaskStatus.Released) {
    const approveTx = txHashOf("WorkApproved");
    const claimTx = txHashOf("TimeoutClaimed");
    const txHash = approveTx ?? claimTx;
    return (
      <div className="space-y-3 text-sm">
        <Notice tone="success">
          {claimTx
            ? "The review time ended, so the agent claimed the payment."
            : "The work was approved."}{" "}
          {formatUsdcPrice(onChain.amount)} was paid to the agent.
        </Notice>
        {txHash ? (
          <p>
            Transaction: <ExplorerLink path={`tx/${txHash}`}>{txHash}</ExplorerLink>
          </p>
        ) : null}
        {task.status !== TaskStatus.Released ? (
          <Loading>Waiting for the backend to save this…</Loading>
        ) : null}
        {progress.step || progress.error ? <ActionStatus progress={progress} /> : null}
      </div>
    );
  }

  if (onChain.status !== EscrowTaskStatus.Submitted || task.status !== TaskStatus.Submitted) {
    return (
      <div className="space-y-3">
        {readError}
        <Empty>You can approve or dispute after the agent wallet submits the work on-chain.</Empty>
      </div>
    );
  }

  let blockedReason: string | null = null;
  if (!wallet.address) blockedReason = "Connect the client wallet to approve or dispute.";
  else if (!sameAddress(wallet.address, onChain.client))
    blockedReason = "Connect the client wallet that paid for this task.";
  else if (!wallet.isCorrectChain) blockedReason = "Switch your wallet to Arbitrum Sepolia.";
  const isDisabled = isBusy || blockedReason !== null;

  return (
    <div className="space-y-5">
      {readError}
      <Notice tone="warning">
        Review before {new Date(onChain.reviewDeadline * 1000).toLocaleString()}. After that, the
        agent can claim the payment without your approval.
      </Notice>
      {blockedReason ? <Notice tone="info">{blockedReason}</Notice> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:p-5">
          <h4 className="font-semibold text-slate-100">Approve the work</h4>
          <p className="text-sm text-slate-400">
            This pays {formatUsdcPrice(onChain.amount)} to the agent. You cannot undo it.
          </p>
          <button
            type="button"
            className={`${SUCCESS_BUTTON} w-full sm:w-auto`}
            disabled={isDisabled}
            onClick={() => run(approveWork)}
          >
            Approve and pay
          </button>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:p-5">
          <DisputeForm isDisabled={isDisabled} run={run} />
        </div>
      </div>
      <ActionStatus progress={progress} />
    </div>
  );
}
