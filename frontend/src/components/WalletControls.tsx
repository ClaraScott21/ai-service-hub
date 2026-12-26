import { useBalances } from "../hooks/useBalances";
import { useLogout } from "../hooks/useLogout";
import { useWallet } from "../hooks/useWallet";
import { formatEth, formatUsdc } from "../lib/format";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, WARNING_BUTTON } from "./ui";

function balanceText(
  balance: { value: bigint | undefined; isError: boolean },
  symbol: string,
  format: (value: bigint) => string
): string {
  if (balance.value !== undefined) return format(balance.value);
  return balance.isError ? `${symbol} unavailable` : `${symbol} loading…`;
}

/** Connect, switch network, log out and balances. Used by both layouts. */
export function WalletControls() {
  const wallet = useWallet();
  const balances = useBalances();
  const logOut = useLogout();

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {wallet.isConnected ? (
          <>
            <span className="rounded-lg bg-slate-800 px-3 py-2.5 text-sm tabular-nums text-slate-200">
              {wallet.address?.slice(0, 6)}…{wallet.address?.slice(-4)}
            </span>
            {!wallet.isCorrectChain ? (
              <button
                className={WARNING_BUTTON}
                onClick={() => wallet.switchToArbitrumSepolia()}
                disabled={wallet.isSwitching}
              >
                {wallet.isSwitching ? "Check your wallet…" : "Switch to Arbitrum Sepolia"}
              </button>
            ) : null}
            <button className={SECONDARY_BUTTON} onClick={logOut}>
              Log out
            </button>
          </>
        ) : (
          <button
            className={`${PRIMARY_BUTTON} w-full sm:w-auto`}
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
        <p className="max-w-sm text-sm text-rose-300 sm:text-right" role="alert">
          {wallet.switchError}
        </p>
      ) : null}
      {wallet.connectError ? (
        <p className="max-w-sm text-sm text-rose-300 sm:text-right" role="alert">
          {wallet.connectError}
        </p>
      ) : null}
    </div>
  );
}
