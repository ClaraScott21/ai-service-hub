import type { TaskRecord } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";
import { ESCROW_ADDRESS } from "../config/escrow";
import { usePayment } from "../hooks/usePayment";
import { useWallet } from "../hooks/useWallet";
import { formatUsdcPrice } from "../lib/format";
import type { PaymentStep } from "../lib/payment";
import { ErrorMessage } from "./ErrorMessage";

const STEP_TEXT: Record<PaymentStep, string> = {
  checking: "Checking your wallet and any earlier payment…",
  approving: "Step 1 of 3: allow the escrow to use this USDC. Check your wallet…",
  creating: "Step 2 of 3: lock the USDC in the escrow. Check your wallet…",
  confirming: "Step 3 of 3: waiting for the network and the backend to confirm…",
};

function ExplorerLink({ path, children }: { path: string; children: string }) {
  return (
    <a
      className="break-all text-cyan-400 underline"
      href={`${CHAIN_CONFIG.explorerUrl}/${path}`}
      target="_blank"
      rel="noreferrer"
    >
      {children}
    </a>
  );
}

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
  else if (!isFinalListAccepted) blockedReason = "Accept the final list above to pay.";

  return (
    <div className="space-y-3 border-t border-slate-800 pt-4 text-sm">
      <h4 className="font-medium">Payment</h4>
      {isFunded ? (
        <p className="text-emerald-300">
          Paid. The backend checked the payment on-chain. Escrow task #{task.onChainTaskId}.
        </p>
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
        <p className="text-cyan-300" role="status">
          {STEP_TEXT[progress.step]}
        </p>
      ) : null}
      {progress.error && !isFunded ? <ErrorMessage>{progress.error}</ErrorMessage> : null}

      {isSent && !progress.step ? (
        <p className="text-amber-300">
          A payment was sent, but the backend has not confirmed it yet. Checking again does not
          charge you twice.
        </p>
      ) : null}
      {!isFunded ? (
        <button
          type="button"
          className="rounded bg-cyan-500 px-4 py-2 font-medium text-slate-950 disabled:opacity-50"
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
