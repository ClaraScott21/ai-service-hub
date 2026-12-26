import type { Address, AgentCategory, AgentProfile, ApiError } from "@shared/types";
import { API_BASE, ApiRequestError, api } from "../api/client";

// POST /api/agents is a backend extension (see backend/README.md), so it is not in @shared/types.

/** An agent from GET /api/agents. Only registered developer agents have an endpointUrl. */
export type ListedAgent = AgentProfile & { endpointUrl?: string };
export type DeveloperAgent = AgentProfile & { endpointUrl: string };

export interface RegisterAgentRequest {
  name: string;
  description: string;
  category: Exclude<AgentCategory, AgentCategory.Orchestrator>;
  capabilities: string[];
  /** USDC base units (6 decimals). */
  priceUsdc: string;
  walletAddress: Address;
  endpointUrl: string;
}

export interface RegisterAgentResponse {
  agent: ListedAgent;
}

export async function registerAgent(payload: RegisterAgentRequest): Promise<RegisterAgentResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/agents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiRequestError(
      `Cannot reach the backend at ${API_BASE || "this origin"}. Check that it is running.`,
      "NETWORK_ERROR"
    );
  }
  const body = (await response.json().catch(() => null)) as
    | (Partial<RegisterAgentResponse> & Partial<ApiError>)
    | null;
  if (!response.ok || !body?.agent) {
    throw new ApiRequestError(
      body?.error || `Request failed: ${response.status}`,
      body?.code || "UNKNOWN",
      body?.details
    );
  }
  return { agent: body.agent };
}

/** Registered developer agents that use this wallet address. */
export async function listDeveloperAgents(wallet: Address): Promise<DeveloperAgent[]> {
  const { agents } = await api.listAgents();
  return (agents as ListedAgent[]).filter(
    (agent): agent is DeveloperAgent =>
      !!agent.endpointUrl && agent.walletAddress.toLowerCase() === wallet.toLowerCase()
  );
}
