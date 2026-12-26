import { ReactNode } from "react";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useBalances } from "../hooks/useBalances";
import { useWallet } from "../hooks/useWallet";
import { formatEth, formatUsdc } from "../lib/format";
import { CHAIN_CONFIG } from "@shared/types";

const VIEWS = [
  { id: "marketplace", label: "Marketplace / Create Task" },
  { id: "run", label: "Live Agent Run" },
  { id: "preview", label: "Result Preview" },
  { id: "dispute", label: "Dispute Proof" },
] as const;

export type ViewId = (typeof VIEWS)[number]["id"];

function balanceText(
  balance: { value: bigint | undefined; isError: boolean },
  symbol: string,
  format: (value: bigint) => string
): string {
  if (balance.value !== undefined) return format(balance.value);
  return balance.isError ? `${symbol} unavailable` : `${symbol} loading…`;
}

export function Layout({
  view,
  onViewChange,
  children,
}: {
  view: ViewId;
  onViewChange: (view: ViewId) => void;
  children: ReactNode;
}) {
  const wallet = useWallet();
  const balances = useBalances();
  const { taskId } = useCurrentTask();

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-cyan-400">ETHChiangmai 26</p>
          <h1 className="text-2xl font-semibold">AgentTrust</h1>
          <p className="text-sm text-slate-400">
            Arbitrum Sepolia · USDC escrow · Kleros V2 Court {CHAIN_CONFIG.kleros.courtId}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-3">
            {wallet.isConnected ? (
              <>
                <span className="text-sm text-slate-300">
                  {wallet.address?.slice(0, 6)}…{wallet.address?.slice(-4)}
                </span>
                {!wallet.isCorrectChain ? (
                  <button
                    className="rounded bg-amber-400 px-3 py-2 text-sm font-medium text-slate-950 disabled:opacity-60"
                    onClick={() => wallet.switchToArbitrumSepolia()}
                    disabled={wallet.isSwitching}
                  >
                    {wallet.isSwitching ? "Check your wallet…" : "Switch to Arbitrum Sepolia"}
                  </button>
                ) : null}
                <button
                  className="rounded bg-slate-800 px-3 py-2 text-sm"
                  onClick={() => wallet.disconnect()}
                >
                  Disconnect
                </button>
              </>
            ) : (
              <button
                className="rounded bg-cyan-500 px-3 py-2 text-sm font-medium text-slate-950"
                onClick={() => wallet.connectInjected()}
                disabled={wallet.isPending}
              >
                Connect MetaMask
              </button>
            )}
          </div>
          {wallet.isConnected ? (
            <p className="text-xs text-slate-400">
              Arbitrum Sepolia: {balanceText(balances.eth, "ETH", formatEth)} ·{" "}
              {balanceText(balances.usdc, "USDC", formatUsdc)}
            </p>
          ) : null}
          <p className="text-xs text-slate-500">Current task: {taskId ?? "none yet"}</p>
          {wallet.isConnected && !wallet.isCorrectChain && wallet.switchError ? (
            <p className="max-w-sm text-right text-xs text-amber-300" role="alert">
              {wallet.switchError}
            </p>
          ) : null}
          {wallet.connectError ? (
            <p className="max-w-sm text-right text-xs text-amber-300" role="alert">
              {wallet.connectError}
            </p>
          ) : null}
        </div>
      </header>
      <nav className="flex flex-wrap gap-2 px-6 py-3 border-b border-slate-800">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            className={`rounded px-3 py-2 text-sm ${
              view === item.id ? "bg-cyan-500 text-slate-950" : "bg-slate-900 text-slate-200"
            }`}
            onClick={() => onViewChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <main className="px-6 py-6">{children}</main>
    </div>
  );
}
