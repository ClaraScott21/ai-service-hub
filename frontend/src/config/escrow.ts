import type { Abi } from "viem";
import type { Address, TaskRecord } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";
import escrow from "@shared/abi/AgentTrustEscrow.json";
import { API_BASE } from "../api/client";

if (escrow.chainId !== CHAIN_CONFIG.chainId) {
  throw new Error("AgentTrustEscrow.json is not for Arbitrum Sepolia.");
}

/** Written by Member 1's deploy script. */
export const ESCROW_ADDRESS = escrow.address as Address;
export const ESCROW_ABI = escrow.abi as Abi;

/**
 * The contract needs a non-empty metadataUri. The plan does not return one yet, so
 * this builds the same URL that the backend saves as metadataUri when work is
 * submitted (backend/src/agents/pipeline.ts). If the backend sends one, it is used.
 */
export function metadataUriFor(task: TaskRecord): string {
  const base =
    API_BASE || (typeof window !== "undefined" ? window.location.origin : "");
  return task.metadataUri || `${base.replace(/\/$/, "")}/preview/${task.id}/`;
}
