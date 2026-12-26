import { CHAIN_CONFIG } from "../../../shared/types";

/**
 * Chain verification helpers.
 * Member 3 must verify receipts on Arbitrum Sepolia before trusting confirm-funded,
 * approve, dispute, or ruling requests. Never mark a task paid from client claims alone.
 */
export function getRpcUrl(): string {
  return process.env.ARBITRUM_SEPOLIA_RPC_URL || CHAIN_CONFIG.rpcUrl;
}

export function notImplemented(feature: string): never {
  throw new Error(`${feature} is not implemented yet`);
}
