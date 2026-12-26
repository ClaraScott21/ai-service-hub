import { formatUnits } from "viem";
import { CHAIN_CONFIG } from "@shared/types";

function formatAmount(value: bigint, decimals: number, maxDigits: number): string {
  if (value === 0n) return "0";
  const amount = Number(formatUnits(value, decimals));
  const smallest = 10 ** -maxDigits;
  // Never show a small but real balance as zero.
  if (amount < smallest) return `<${smallest.toFixed(maxDigits)}`;
  return amount.toLocaleString("en-US", { maximumFractionDigits: maxDigits });
}

/** USDC base units (6 decimals) to text. 2000000 becomes "2 USDC". */
export function formatUsdc(baseUnits: bigint): string {
  return `${formatAmount(baseUnits, CHAIN_CONFIG.usdcDecimals, 2)} ${CHAIN_CONFIG.usdcSymbol}`;
}

/** Wei to text, for example "0.0123 ETH". */
export function formatEth(wei: bigint): string {
  const { decimals, symbol } = CHAIN_CONFIG.nativeCurrency;
  return `${formatAmount(wei, decimals, 5)} ${symbol}`;
}
