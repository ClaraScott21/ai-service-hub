import type { ActionProgress, ActionStep } from "../lib/taskActions";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ExplorerLink } from "../../components/ExplorerLink";
import { Loading, Notice } from "../../components/ui";

const STEP_TEXT: Record<ActionStep, string> = {
  checking: "Checking the task on the blockchain…",
  wallet: "Check your wallet…",
  network: "Waiting for the network to confirm…",
  backend: "Confirming with the backend…",
};

export function ActionStatus({ progress }: { progress: ActionProgress }) {
  if (!progress.step && !progress.txHash && !progress.error && !progress.warning) return null;
  return (
    <div className="space-y-3 text-sm">
      {progress.step ? <Loading>{STEP_TEXT[progress.step]}</Loading> : null}
      {progress.txHash ? (
        <p className="text-slate-300">
          Transaction:{" "}
          <ExplorerLink path={`tx/${progress.txHash}`}>{progress.txHash}</ExplorerLink>
        </p>
      ) : null}
      {progress.error ? <ErrorMessage>{progress.error}</ErrorMessage> : null}
      {progress.warning ? (
        <Notice tone="warning" role="alert">
          {progress.warning}
        </Notice>
      ) : null}
    </div>
  );
}
