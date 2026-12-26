import type { ActionProgress, ActionStep } from "../lib/taskActions";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ExplorerLink } from "../../components/ExplorerLink";

const STEP_TEXT: Record<ActionStep, string> = {
  checking: "Checking the task on the blockchain…",
  wallet: "Check your wallet…",
  network: "Waiting for the network to confirm…",
  backend: "Confirming with the backend…",
};

export function ActionStatus({ progress }: { progress: ActionProgress }) {
  return (
    <div className="space-y-2 text-sm">
      {progress.step ? (
        <p className="text-cyan-300" role="status">
          {STEP_TEXT[progress.step]}
        </p>
      ) : null}
      {progress.txHash ? (
        <p>
          Transaction:{" "}
          <ExplorerLink path={`tx/${progress.txHash}`}>{progress.txHash}</ExplorerLink>
        </p>
      ) : null}
      {progress.error ? <ErrorMessage>{progress.error}</ErrorMessage> : null}
      {progress.warning ? <ErrorMessage>{progress.warning}</ErrorMessage> : null}
    </div>
  );
}
