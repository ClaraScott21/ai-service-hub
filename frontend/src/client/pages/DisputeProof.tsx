import type { TaskRecord } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus } from "@shared/types";
import { CurrentTaskGate } from "../components/CurrentTaskGate";
import { DisputeSummary } from "../components/DisputeSummary";
import { ErrorMessage } from "../../components/ErrorMessage";
import { EvidenceForm } from "../../components/EvidenceForm";
import { ExplorerLink } from "../../components/ExplorerLink";
import { useEscrowTask } from "../hooks/useEscrowTask";
import { useWallet } from "../../hooks/useWallet";
import { taskEvidence } from "../lib/taskEvidence";
import { hasDispute, sameAddress } from "../../lib/escrowTask";
import { evidenceHref } from "../../lib/evidence";
import { formatUsdcPrice } from "../../lib/format";
import { paymentErrorText } from "../../lib/payment";

const EMPTY_CLASS =
  "rounded border border-dashed border-slate-700 p-6 text-sm text-slate-400";

function DisputeDetails({ task }: { task: TaskRecord }) {
  const wallet = useWallet();
  const { onChain: query, txHashOf } = useEscrowTask(task);
  const onChain = query.data;

  if (!task.onChainTaskId) {
    return <p className={EMPTY_CLASS}>This task is not paid yet, so it has no dispute.</p>;
  }
  const readError = query.error ? (
    <ErrorMessage>{`Could not read the escrow. ${paymentErrorText(query.error)}`}</ErrorMessage>
  ) : null;
  if (!onChain) {
    return readError ?? <p className="text-sm text-slate-400">Reading the escrow…</p>;
  }
  if (!hasDispute(onChain)) {
    return (
      <>
        {readError}
        <p className={EMPTY_CLASS}>
          No dispute for this task. You can raise one on the Result Preview page after the work is
          submitted.
        </p>
      </>
    );
  }

  const raisedTx = txHashOf("DisputeRaised");
  const ruledTx = txHashOf("DisputeResolved");
  const evidenceLink = evidenceHref(onChain.evidenceUri);
  const canSendEvidence =
    onChain.status === EscrowTaskStatus.Disputed &&
    wallet.isCorrectChain &&
    (sameAddress(wallet.address, onChain.client) || sameAddress(wallet.address, onChain.agent));

  return (
    <div className="space-y-5">
      {readError}
      <DisputeSummary task={task} onChain={onChain} />
      <ul className="space-y-2 break-words text-sm text-slate-300">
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
              className="break-all text-cyan-400 underline"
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
        {raisedTx ? (
          <li>
            Dispute transaction: <ExplorerLink path={`tx/${raisedTx}`}>{raisedTx}</ExplorerLink>
          </li>
        ) : null}
        {ruledTx ? (
          <li>
            Ruling transaction: <ExplorerLink path={`tx/${ruledTx}`}>{ruledTx}</ExplorerLink>
          </li>
        ) : null}
      </ul>
      {canSendEvidence && wallet.address ? (
        <EvidenceForm
          key={wallet.address}
          taskId={onChain.id}
          sender={wallet.address}
          getTaskEvidence={() => taskEvidence(task)}
        />
      ) : null}
    </div>
  );
}

export function DisputeProof() {
  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <h2 className="text-xl font-semibold">Dispute Proof</h2>
      <CurrentTaskGate>{(task) => <DisputeDetails key={task.id} task={task} />}</CurrentTaskGate>
    </section>
  );
}
