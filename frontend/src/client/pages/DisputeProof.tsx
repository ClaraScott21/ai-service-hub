import type { TaskRecord } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus, TaskStatus } from "@shared/types";
import { ActionStatus } from "../components/ActionStatus";
import { CurrentTaskGate } from "../components/CurrentTaskGate";
import { DisputeForm } from "../components/DisputeForm";
import { DisputeSummary } from "../components/DisputeSummary";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ExplorerLink } from "../../components/ExplorerLink";
import { CARD, Empty, LINK, Loading, Notice, PageHeader } from "../../components/ui";
import { useEscrowTask } from "../hooks/useEscrowTask";
import { useTaskAction } from "../hooks/useTaskAction";
import { useWallet } from "../../hooks/useWallet";
import { publicPreviewLink } from "../lib/taskEvidence";
import { hasDispute, sameAddress } from "../../lib/escrowTask";
import { evidenceHref } from "../../lib/evidence";
import { formatUsdcPrice } from "../../lib/format";
import { paymentErrorText } from "../../lib/payment";

function DisputeDetails({ task }: { task: TaskRecord }) {
  const wallet = useWallet();
  const { onChain: query, txHashOf } = useEscrowTask(task);
  const { progress, isBusy, run } = useTaskAction(task);
  const onChain = query.data;

  if (!task.onChainTaskId) {
    return <Empty>This task is not paid yet, so it has no dispute.</Empty>;
  }
  const readError = query.error ? (
    <ErrorMessage>{`Could not read the escrow. ${paymentErrorText(query.error)}`}</ErrorMessage>
  ) : null;
  if (!onChain) {
    return readError ?? <Loading>Reading the escrow…</Loading>;
  }
  if (!hasDispute(onChain)) {
    if (onChain.status !== EscrowTaskStatus.Submitted || task.status !== TaskStatus.Submitted) {
      return (
        <>
          {readError}
          <Empty>No dispute for this task. You can raise one here after the work is submitted.</Empty>
        </>
      );
    }

    let blockedReason: string | null = null;
    if (!wallet.address) blockedReason = "Connect the client wallet to raise a dispute.";
    else if (!sameAddress(wallet.address, onChain.client))
      blockedReason = "Connect the client wallet that paid for this task.";
    else if (!wallet.isCorrectChain) blockedReason = "Switch your wallet to Arbitrum Sepolia.";
    const isDisabled = isBusy || blockedReason !== null;

    return (
      <div className="space-y-5">
        {readError}
        {blockedReason ? <Notice tone="info">{blockedReason}</Notice> : null}
        <div className={CARD}>
          <DisputeForm
            isDisabled={isDisabled}
            run={run}
            getPreviewLink={() => publicPreviewLink(task)}
          />
        </div>
        <ActionStatus progress={progress} />
      </div>
    );
  }

  const ruledTx = txHashOf("DisputeResolved");
  const evidenceLink = evidenceHref(onChain.evidenceUri);

  return (
    <div className="space-y-5">
      {readError}
      <div className={`${CARD} space-y-5`}>
        <DisputeSummary task={task} onChain={onChain} />
        <ul className="space-y-2 break-words border-t border-slate-800 pt-5 text-sm text-slate-300">
          <li>
            Escrow task #{onChain.id} · {formatUsdcPrice(onChain.amount)}{" "}
            {onChain.status === EscrowTaskStatus.Disputed
              ? "locked in escrow"
              : onChain.status === EscrowTaskStatus.Released
                ? "paid to the agent"
                : "refunded to the client"}
          </li>
          <li>
            Raised by the {sameAddress(onChain.disputedBy, onChain.client) ? "client" : "agent"}:{" "}
            <ExplorerLink path={`address/${onChain.disputedBy}`}>{onChain.disputedBy}</ExplorerLink>
          </li>
          <li>
            Evidence:{" "}
            {evidenceLink ? (
              <a
                className={`break-all ${LINK}`}
                href={evidenceLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                {onChain.evidenceUri}
              </a>
            ) : (
              onChain.evidenceUri
            )}
          </li>
          <li>
            Court: {CHAIN_CONFIG.kleros.courtName} (#{CHAIN_CONFIG.kleros.courtId})
          </li>
          {ruledTx ? (
            <li>
              Ruling transaction: <ExplorerLink path={`tx/${ruledTx}`}>{ruledTx}</ExplorerLink>
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}

export function DisputeProof() {
  return (
    <section className="space-y-6">
      <PageHeader
        title="Dispute"
        subtitle="Only needed if you do not accept the work. Kleros jurors decide who gets the USDC."
      />
      <CurrentTaskGate>{(task) => <DisputeDetails key={task.id} task={task} />}</CurrentTaskGate>
    </section>
  );
}
