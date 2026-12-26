import type { PublicClient } from "viem";

// The base fee can rise while the client reads the wallet window. This is only a limit:
// the network charges the real base fee, not the maximum.
const BASE_FEE_MARGIN = 3n;

/**
 * Fresh gas fees with a safety margin, to avoid "max fee per gas less than block base fee".
 * Call this just before each wallet request. Do not pass the result to a simulation: without
 * a gas limit, the node would check the balance against a very large gas cost.
 */
export async function freshFees(client: Pick<PublicClient, "getBlock" | "estimateMaxPriorityFeePerGas">) {
  const [block, maxPriorityFeePerGas] = await Promise.all([
    client.getBlock({ blockTag: "latest" }),
    client.estimateMaxPriorityFeePerGas(),
  ]);
  if (block.baseFeePerGas === null) {
    throw new Error("Could not read the network fee. Try again.");
  }
  return {
    maxFeePerGas: block.baseFeePerGas * BASE_FEE_MARGIN + maxPriorityFeePerGas,
    maxPriorityFeePerGas,
  };
}
