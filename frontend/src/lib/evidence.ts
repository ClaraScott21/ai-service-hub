import { parseEventLogs, WaitForTransactionReceiptTimeoutError } from "viem";
import type { Config } from "wagmi";
import { getPublicClient, simulateContract, writeContract } from "wagmi/actions";
import type { Address, Hex } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";
import { ESCROW_ABI, ESCROW_ADDRESS } from "../config/escrow";

/** Returns a problem to show, or null when other people could open the link. */
export function evidenceLinkProblem(link: string): string | null {
  const help = "Enter a full link that starts with https:// or ipfs://";
  if (/\s/.test(link)) return help;
  if (/^ipfs:\/\/[^/]+/.test(link)) return null;
  try {
    const url = new URL(link);
    if (url.protocol !== "https:") return help;
    if (/^(localhost|127\.|\[::1\])/.test(url.hostname)) {
      return "Other people cannot open a localhost link. Use a public link.";
    }
    return null;
  } catch {
    return help;
  }
}

/** Calls submitEvidence and returns the hash only after the escrow recorded it. */
export async function submitEvidence(
  config: Config,
  sender: Address,
  taskId: string,
  link: string,
  onSent: (hash: Hex) => void
): Promise<Hex> {
  const chainId = CHAIN_CONFIG.chainId;
  const client = getPublicClient(config, { chainId });
  if (!client) throw new Error("No connection to Arbitrum Sepolia.");

  const call = {
    chainId,
    account: sender,
    address: ESCROW_ADDRESS,
    abi: ESCROW_ABI,
    functionName: "submitEvidence",
    args: [BigInt(taskId), link],
  } as const;
  // Finds contract errors before the wallet opens.
  await simulateContract(config, call);
  const hash = await writeContract(config, call);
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
  if (receipt.status !== "success") {
    throw new Error("The transaction failed on-chain. The evidence was not saved.");
  }
  const saved = parseEventLogs({
    abi: ESCROW_ABI,
    eventName: "CounterEvidenceSubmitted",
    logs: receipt.logs,
  }).some((log) => log.address.toLowerCase() === ESCROW_ADDRESS.toLowerCase());
  if (!saved) throw new Error("The transaction was cancelled in the wallet. No evidence was saved.");
  return receipt.transactionHash;
}
