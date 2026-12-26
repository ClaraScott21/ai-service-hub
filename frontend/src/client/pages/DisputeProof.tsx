import type { TaskRecord } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus, TaskStatus } from "@shared/types";
import { ActionStatus } from "../components/ActionStatus";
import { CurrentTaskGate } from "../components/CurrentTaskGate";
import { DisputeConfirmations } from "../components/DisputeConfirmations";
import { DisputeForm } from "../components/DisputeForm";
import { DisputeSummary } from "../components/DisputeSummary";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ExplorerLink } from "../../components/ExplorerLink";
import { CARD, Empty, LINK, Loading, Notice, PageHeader } from "../../components/ui";
import { useClientEvidence } from "../hooks/useClientEvidence";
import { useEscrowTask } from "../hooks/useEscrowTask";
import { useTaskAction } from "../hooks/useTaskAction";
import { useWallet } from "../../hooks/useWallet";
import { hasDispute, sameAddress, type EscrowTask } from "../../lib/escrowTask";
import { evidenceHref } from "../../lib/evidence";
import { formatUsdcPrice } from "../../lib/format";
import { paymentErrorText } from "../../lib/payment";

function DisputeDetails({ task }: { task: TaskRecord }) {
  const wallet = useWallet();
  const { onChain: query } = useEscrowTask(task);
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
  const isRaised = hasDispute(onChain);
  const canRaise =
    onChain.status === EscrowTaskStatus.Submitted && task.status === TaskStatus.Submitted;
  let blockedReason: string | null = null;
  if (!wallet.address) blockedReason = "Connect the client wallet to continue.";
  else if (!sameAddress(wallet.address, onChain.client))
    blockedReason = "Connect the client wallet that paid for this task.";
  else if (!wallet.isCorrectChain) blockedReason = "Switch your wallet to Arbitrum Sepolia.";

  return (
    <div className="space-y-5">
      {readError}
      {isRaised ? <OpenDispute task={task} onChain={onChain} /> : null}
      {isRaised || canRaise ? (
        <ReasonSteps
          task={task}
          onChain={onChain}
          isRaised={isRaised}
          blockedReason={blockedReason}
        />
      ) : (
        <Empty>No dispute for this task. You can raise one here after the work is submitted.</Empty>
      )}
    </div>
  );
}

/** The two confirmations, and the form while there is something left to send. */
function ReasonSteps({
  task,
  onChain,
  isRaised,
  blockedReason,
}: {
  task: TaskRecord;
  onChain: EscrowTask;
  isRaised: boolean;
  blockedReason: string | null;
}) {
  const { txHashOf } = useEscrowTask(task);
  const { progress, isBusy, run } = useTaskAction(task);
  const evidence = useClientEvidence(task, onChain, isRaised);
  const isOpen = onChain.status === EscrowTaskStatus.Disputed;
  const isSending = isBusy && progress.confirmation !== undefined;

  // A form that was already sent, or a dispute that is over, needs no answers any more.
  const isFormNeeded =
    !isRaised || (isOpen && !evidence.data && (evidence.isFetched || !!evidence.error));
  // The details above already show the transactions, so repeat only the messages.
  const messages = { ...progress, txHash: undefined };

  return (
    <div className={`${CARD} space-y-6`}>
      <DisputeConfirmations
        isRaised={isRaised}
        raisedTx={txHashOf("DisputeRaised")}
        evidenceTx={evidence.data}
        progress={progress}
      />
      {progress.confirmation ? <ActionStatus progress={messages} /> : null}
      {evidence.error && isOpen ? (
        <Notice tone="warning">
          {`Could not check if your reason was already sent. Look at the Kleros case before you send it again. ${paymentErrorText(evidence.error)}`}
        </Notice>
      ) : null}
      {isRaised && !isOpen && evidence.data === null ? (
        <p className="text-sm text-slate-400">
          The dispute is over, so a reason cannot be sent any more.
        </p>
      ) : null}
      {isFormNeeded ? (
        <div className={isSending ? "hidden" : "space-y-5 border-t border-slate-800 pt-5"}>
          {blockedReason ? <Notice tone="info">{blockedReason}</Notice> : null}
          <DisputeForm
            task={task}
            isRaised={isRaised}
            isDisabled={isBusy || blockedReason !== null}
            run={run}
          />
        </div>
      ) : null}
    </div>
  );
}

function OpenDispute({ task, onChain }: { task: TaskRecord; onChain: EscrowTask }) {
  const { txHashOf } = useEscrowTask(task);
  const ruledTx = txHashOf("DisputeResolved");
  const evidenceLink = evidenceHref(onChain.evidenceUri);

  return (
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
