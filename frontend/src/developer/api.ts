import type {
  AgentProfile,
  ApiError,
  RegisterAgentRequest,
  RegisterAgentResponse,
} from "@shared/types";
import { API_BASE, ApiRequestError, api } from "../api/client";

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

export async function listAgents(): Promise<AgentProfile[]> {
  return (await api.listAgents()).agents;
}
