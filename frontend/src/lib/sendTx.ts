import { WaitForTransactionReceiptTimeoutError, type Abi, type TransactionReceipt } from "viem";
import type { Config } from "wagmi";
import { getPublicClient, simulateContract, writeContract } from "wagmi/actions";
import type { Address, Hex } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";
import { freshFees } from "./fees";

export function arbitrumClient(config: Config) {
  const client = getPublicClient(config, { chainId: CHAIN_CONFIG.chainId });
  if (!client) throw new Error("No connection to Arbitrum Sepolia.");
  return client;
}

/**
 * Simulates, sends with fresh gas fees, and waits for a successful receipt.
 * The caller must still look for its event: a wallet can replace a transaction.
 */
export async function sendTx(
  config: Config,
  request: {
    account: Address;
    address: Address;
    abi: Abi;
    functionName: string;
    args: readonly unknown[];
    value?: bigint;
  },
  onSent: (hash: Hex) => void
): Promise<TransactionReceipt> {
  const client = arbitrumClient(config);
  const call = { ...request, chainId: CHAIN_CONFIG.chainId };
  // Finds contract errors before the wallet opens.
  await simulateContract(config, call);
  const hash = await writeContract(config, { ...call, ...(await freshFees(client)) });
  onSent(hash);

  let receipt;
  try {
    receipt = await client.waitForTransactionReceipt({ hash, timeout: 90_000 });
  } catch (error) {
    if (!(error instanceof WaitForTransactionReceiptTimeoutError)) throw error;
    throw new Error("The network has not confirmed this yet. Check the link before you try again.");
  }
  // The wallet may have replaced the transaction, for example to speed it up.
  onSent(receipt.transactionHash);
  if (receipt.status !== "success") throw new Error("The transaction failed on-chain.");
  return receipt;
}
