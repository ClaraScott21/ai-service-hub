import type { ReactNode } from "react";
import type { Hex } from "@shared/types";
import { Badge, type Tone } from "../../components/ui";
import { ExplorerLink } from "../../components/ExplorerLink";
import type { ActionProgress } from "../lib/taskActions";

function Confirmation({
  number,
  title,
  isDone,
  isActive,
  progress,
  txHash,
  children,
}: {
  number: 1 | 2;
  title: string;
  isDone: boolean;
  isActive: boolean;
  progress: ActionProgress;
  txHash?: Hex;
  children: ReactNode;
}) {
  let state: { text: string; tone: Tone } = { text: "Not sent yet", tone: "neutral" };
  if (isDone) state = { text: "Confirmed", tone: "success" };
  else if (isActive && progress.step === "wallet") state = { text: "Check your wallet", tone: "warning" };
  else if (isActive && progress.step === "network") state = { text: "Waiting for the network", tone: "info" };
  else if (isActive && progress.step) state = { text: "Checking", tone: "info" };
  else if (isActive && progress.error) state = { text: "Not finished", tone: "danger" };
  return (
    <li className="flex gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4" data-confirmation={number}>
      <span
        aria-hidden="true"
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${
          isDone ? "border-emerald-500 text-emerald-300" : "border-slate-600 text-slate-300"
        }`}
      >
        {isDone ? "✓" : number}
      </span>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-medium text-slate-100">{title}</p>
          <Badge tone={state.tone}>{state.text}</Badge>
        </div>
        <p className="text-xs leading-relaxed text-slate-400">{children}</p>
        {txHash ? (
          <p className="text-xs">
            Transaction: <ExplorerLink path={`tx/${txHash}`}>{txHash}</ExplorerLink>
          </p>
        ) : null}
      </div>
    </li>
  );
}

/** The two wallet confirmations of a dispute. "Confirmed" comes only from the blockchain. */
export function DisputeConfirmations({
  isRaised,
  raisedTx,
  evidenceTx,
  progress,
}: {
  isRaised: boolean;
  raisedTx?: Hex;
  evidenceTx?: Hex | null;
  progress: ActionProgress;
}) {
  const active = progress.confirmation;
  return (
    <div className="space-y-3">
      <h4 className="font-semibold text-slate-100">Your wallet asks two times</h4>
      <ol className="grid gap-3 md:grid-cols-2">
        <Confirmation
          number={1}
          title="Raise the dispute"
          isDone={isRaised}
          isActive={active === 1}
          progress={progress}
          txHash={raisedTx ?? (active === 1 ? progress.txHash : undefined)}
        >
          Pays the Kleros fee and gas, and saves your screenshot link in the escrow.
        </Confirmation>
        <Confirmation
          number={2}
          title="Send your reason to the jurors"
          isDone={!!evidenceTx}
          isActive={active === 2}
          progress={progress}
          txHash={evidenceTx ?? (active === 2 ? progress.txHash : undefined)}
        >
          Pays only gas, and saves your answers in the Kleros evidence contract.
        </Confirmation>
      </ol>
    </div>
  );
}
