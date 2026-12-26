import type { TaskRecord } from "@shared/types";
import { ESCROW_ADDRESS } from "../../config/escrow";
import { usePayment } from "../hooks/usePayment";
import { useWallet } from "../../hooks/useWallet";
import { formatUsdcPrice } from "../../lib/format";
import type { PaymentStep } from "../../lib/payment";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ExplorerLink } from "../../components/ExplorerLink";
import { Loading, Notice, PRIMARY_BUTTON } from "../../components/ui";

const STEP_TEXT: Record<PaymentStep, string> = {
  checking: "Checking your wallet and any earlier payment…",
  approving: "Step 1 of 3: allow the escrow to use this USDC. Check your wallet…",
  creating: "Step 2 of 3: lock the USDC in the escrow. Check your wallet…",
  confirming: "Step 3 of 3: waiting for the network and the backend to confirm…",
};

export function PaymentPanel({
  task,
  isFinalListAccepted,
}: {
  task: TaskRecord;
  isFinalListAccepted: boolean;
}) {
  const wallet = useWallet();
  const { progress, isPaying, pay } = usePayment(task);

  const isFunded = !!task.fundTxHash;
  const createTx = task.fundTxHash ?? progress.createTx;
  const isSent = !isFunded && !!createTx;

  let blockedReason: string | null = null;
  if (!wallet.address) blockedReason = "Connect your wallet to pay.";
  else if (wallet.address.toLowerCase() !== task.clientWallet.toLowerCase())
    blockedReason = "Connect the wallet that made this plan.";
  else if (!wallet.isCorrectChain) blockedReason = "Switch your wallet to Arbitrum Sepolia.";
  else if (!isFinalListAccepted) blockedReason = "Confirm the final list above to pay.";

  return (
    <div className="space-y-4 border-t border-slate-800 pt-5 text-sm">
      <h4 className="font-semibold text-slate-100">Payment</h4>
      {isFunded ? (
        <Notice tone="success">
          Paid. The backend checked the payment on-chain. Escrow task #{task.onChainTaskId}.
        </Notice>
      ) : (
        <p className="text-slate-400">
          When you pay, your USDC is locked in the escrow contract. It does not go to the agent yet.
        </p>
      )}

      <ul className="space-y-1 text-slate-300">
        <li>
          Escrow: <ExplorerLink path={`address/${ESCROW_ADDRESS}`}>{ESCROW_ADDRESS}</ExplorerLink>
        </li>
        {progress.approveTx ? (
          <li>
            USDC approval:{" "}
            <ExplorerLink path={`tx/${progress.approveTx}`}>{progress.approveTx}</ExplorerLink>
          </li>
        ) : null}
        {createTx ? (
          <li>
            Payment: <ExplorerLink path={`tx/${createTx}`}>{createTx}</ExplorerLink>
          </li>
        ) : null}
      </ul>

      {progress.step ? (
        <Loading>{STEP_TEXT[progress.step]}</Loading>
      ) : null}
      {progress.error && !isFunded ? <ErrorMessage>{progress.error}</ErrorMessage> : null}

      {isSent && !progress.step ? (
        <Notice tone="warning">
          A payment was sent, but the backend has not confirmed it yet. Checking again does not
          charge you twice.
        </Notice>
      ) : null}
      {!isFunded ? (
        <button
          type="button"
          className={`${PRIMARY_BUTTON} w-full sm:w-auto`}
          disabled={isPaying || (!isSent && blockedReason !== null)}
          onClick={() => pay(isFinalListAccepted)}
        >
          {isPaying
            ? "Working…"
            : isSent
              ? "Check payment again"
              : `Pay ${task.quotedPriceUsdc ? formatUsdcPrice(task.quotedPriceUsdc) : ""} into escrow`}
        </button>
      ) : null}
      {!isFunded && !isSent && blockedReason ? (
        <p className="text-slate-400">{blockedReason}</p>
      ) : null}
    </div>
  );
}
