import type {
  AgentJobSummary,
  AgentProfile,
  ApiError,
  DeleteAgentRequest,
  DeleteAgentResponse,
  ListAgentJobsResponse,
  RegisterAgentRequest,
  RegisterAgentResponse,
  UpdateAgentRequest,
  UpdateAgentResponse,
} from "@shared/types";
import { API_BASE, ApiRequestError, api } from "../api/client";

async function request<T>(
  method: string,
  path: string,
  payload?: unknown,
  headers?: Record<string, string>
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(headers || {}) },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
  } catch {
    throw new ApiRequestError(
      `Cannot reach the backend at ${API_BASE || "this origin"}. Check that it is running.`,
      "NETWORK_ERROR"
    );
  }
  const body = (await response.json().catch(() => null)) as T | Partial<ApiError> | null;
  if (!response.ok || body === null) {
    const apiError = (body ?? {}) as Partial<ApiError>;
    throw new ApiRequestError(
      apiError.error || `Request failed: ${response.status}`,
      apiError.code || "UNKNOWN",
      apiError.details
    );
  }
  return body as T;
}

const agentPath = (id: string) => `/api/agents/${encodeURIComponent(id)}`;

export async function listAgents(): Promise<AgentProfile[]> {
  return (await api.listAgents()).agents;
}

export const registerAgent = (payload: RegisterAgentRequest) =>
  request<RegisterAgentResponse>("POST", "/api/agents", payload);

export const updateAgent = (id: string, payload: UpdateAgentRequest) =>
  request<UpdateAgentResponse>("PATCH", agentPath(id), payload);

export const deleteAgent = (id: string, payload: DeleteAgentRequest) =>
  request<DeleteAgentResponse>("DELETE", agentPath(id), payload);

export interface AgentAuthHeaders {
  signature: string;
  timestamp: number;
}

function agentAuthHeaders(auth: AgentAuthHeaders): Record<string, string> {
  return {
    "x-agent-signature": auth.signature,
    "x-agent-timestamp": String(auth.timestamp),
  };
}

/** Private webhook URL for one agent. Requires the owner's wallet signature. */
export async function getPrivateAgent(id: string, auth: AgentAuthHeaders): Promise<AgentProfile> {
  return (await request<{ agent: AgentProfile }>("GET", agentPath(id), undefined, agentAuthHeaders(auth)))
    .agent;
}

/** Funded jobs for one agent. Requires the owner's wallet signature. */
export async function listAgentJobs(id: string, auth: AgentAuthHeaders): Promise<AgentJobSummary[]> {
  return (
    await request<ListAgentJobsResponse>("GET", `${agentPath(id)}/jobs`, undefined, agentAuthHeaders(auth))
  ).jobs;
}
