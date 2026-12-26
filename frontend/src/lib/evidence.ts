import { parseAbi, parseEventLogs } from "viem";
import type { Config } from "wagmi";
import type { Address, Hex, OnChainTask } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus } from "@shared/types";
import { ESCROW_ABI, ESCROW_ADDRESS } from "../config/escrow";
import { SEARCH_BLOCKS } from "./escrowTask";
import { arbitrumClient, sendTx } from "./sendTx";

/**
 * Checked against the deployed Kleros EvidenceModule. The function is nonpayable.
 * _externalDisputeID is the escrow task ID, because AgentTrustEscrow puts its task ID
 * there in DisputeRequest. It is not the Kleros case number.
 */
const EVIDENCE_MODULE_ABI = parseAbi([
  "function submitEvidence(uint256 _externalDisputeID, string _evidence)",
  "event Evidence(uint256 indexed _externalDisputeID, address indexed _party, string _evidence)",
]);

export interface EvidenceInput {
  name: string;
  description: string;
  /** A public https:// or ipfs:// link. */
  fileURI: string;
}

/** Turns an https:// or ipfs:// evidence URI into a browser-openable HTTPS link. */
export function evidenceHref(uri: string): string | null {
  const link = uri.trim();
  if (link.startsWith("https://")) return link;
  if (!link.startsWith("ipfs://")) return null;
  const path = link.slice("ipfs://".length).replace(/^ipfs\//, "");
  return path ? `https://ipfs.io/ipfs/${path}` : null;
}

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

/** True only for an https:// link on a normal public web address. IP addresses do not count. */
export function isPublicHttpsUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const isIpAddress = host.startsWith("[") || /^[\d.]+$/.test(host);
  return (
    url.protocol === "https:" &&
    host.includes(".") &&
    !isIpAddress &&
    !/\.(localhost|local|internal|lan|home|test)$/.test(host)
  );
}

/** Returns a problem to show, or null when the evidence can be sent. */
export function evidenceProblem({ name, description, fileURI }: EvidenceInput): string | null {
  if (!name.trim()) return "Enter a title.";
  if (!description.trim()) return "Enter a description.";
  return evidenceLinkProblem(fileURI.trim());
}

/** Builds the JSON that the Kleros case page reads. */
export function evidenceJson({ name, description, fileURI }: EvidenceInput): string {
  const link = fileURI.trim();
  const isIpfs = link.startsWith("ipfs://");
  return JSON.stringify({
    name: name.trim(),
    // Kleros opens every fileURI through its IPFS gateway, so an https link does not
    // open there. Adding it to the description lets jurors still read it.
    description: isIpfs ? description.trim() : `${description.trim()}\n\nLink: ${link}`,
    fileURI: isIpfs ? link.replace("ipfs://", "/ipfs/") : link,
  });
}

/**
 * Sends evidence for a disputed escrow task to the Kleros EvidenceModule.
 * Returns the hash only after the module recorded this exact evidence.
 */
export async function submitEvidence(
  config: Config,
  sender: Address,
  onChainTaskId: string,
  input: EvidenceInput,
  onSent: (hash: Hex) => void
): Promise<Hex> {
  const problem = evidenceProblem(input);
  if (problem) throw new Error(problem);

  // The module accepts evidence from anyone for any ID, so check the task here.
  const task = (await arbitrumClient(config).readContract({
    address: ESCROW_ADDRESS,
    abi: ESCROW_ABI,
    functionName: "getTask",
    args: [BigInt(onChainTaskId)],
  })) as Pick<OnChainTask, "client" | "agent" | "status">;
  if (task.status !== EscrowTaskStatus.Disputed) {
    throw new Error("This task has no open dispute, so evidence cannot be sent.");
  }
  if (![task.client, task.agent].some((party) => party.toLowerCase() === sender.toLowerCase())) {
    throw new Error("Only the client or the agent of this task can send evidence here.");
  }

  const evidence = evidenceJson(input);
  const receipt = await sendTx(
    config,
    {
      account: sender,
      address: CHAIN_CONFIG.kleros.evidenceModule,
      abi: EVIDENCE_MODULE_ABI,
      functionName: "submitEvidence",
      args: [BigInt(onChainTaskId), evidence],
    },
    onSent
  );
  const isSaved = parseEventLogs({
    abi: EVIDENCE_MODULE_ABI,
    eventName: "Evidence",
    logs: receipt.logs,
  }).some(
    (log) =>
      log.address.toLowerCase() === CHAIN_CONFIG.kleros.evidenceModule.toLowerCase() &&
      log.args._externalDisputeID === BigInt(onChainTaskId) &&
      log.args._evidence === evidence
  );
  if (!isSaved) {
    throw new Error("The transaction was cancelled in the wallet. No evidence was saved.");
  }
  return receipt.transactionHash;
}

/** Evidence with this title that this address already sent for an escrow task, or null. */
export async function findEvidenceTx(
  config: Config,
  sender: Address,
  onChainTaskId: string,
  name: string
): Promise<Hex | null> {
  const client = arbitrumClient(config);
  const latest = await client.getBlockNumber({ cacheTime: 0 });
  const logs = await client.getLogs({
    address: CHAIN_CONFIG.kleros.evidenceModule,
    event: EVIDENCE_MODULE_ABI[1],
    args: { _externalDisputeID: BigInt(onChainTaskId), _party: sender },
    fromBlock: latest > SEARCH_BLOCKS ? latest - SEARCH_BLOCKS : 0n,
    toBlock: "latest",
  });
  const match = logs.find((log) => {
    try {
      return JSON.parse(log.args._evidence ?? "").name === name;
    } catch {
      return false;
    }
  });
  return match?.transactionHash ?? null;
}
