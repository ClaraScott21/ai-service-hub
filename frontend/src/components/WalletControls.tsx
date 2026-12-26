import { useBalances } from "../hooks/useBalances";
import { useWallet } from "../hooks/useWallet";
import { formatEth, formatUsdc } from "../lib/format";

function balanceText(
  balance: { value: bigint | undefined; isError: boolean },
  symbol: string,
  format: (value: bigint) => string
): string {
  if (balance.value !== undefined) return format(balance.value);
  return balance.isError ? `${symbol} unavailable` : `${symbol} loading…`;
}

/** Connect, switch network, disconnect and balances. Used by both layouts. */
export function WalletControls() {
  const wallet = useWallet();
  const balances = useBalances();

  return (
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
  );
}
