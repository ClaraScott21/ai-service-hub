import type {
  ApproveTaskRequest,
  ApproveTaskResponse,
  ConfirmFundedRequest,
  ConfirmFundedResponse,
  DisputeTaskRequest,
  DisputeTaskResponse,
  GetTaskResponse,
  HealthResponse,
  ListAgentsResponse,
  PlanTaskRequest,
  PlanTaskResponse,
  RulingTaskRequest,
  RulingTaskResponse,
} from "@shared/types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });

  const body = (await response.json()) as T | { error?: string };
  if (!response.ok) {
    const message =
      typeof body === "object" && body && "error" in body && body.error
        ? body.error
        : `Request failed: ${response.status}`;
    throw new Error(message);
  }
  return body as T;
}

export const api = {
  health: () => request<HealthResponse>("/api/health"),
  listAgents: () => request<ListAgentsResponse>("/api/agents"),
  planTask: (payload: PlanTaskRequest) =>
    request<PlanTaskResponse>("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  confirmFunded: (taskId: string, payload: ConfirmFundedRequest) =>
    request<ConfirmFundedResponse>(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getTask: (taskId: string) => request<GetTaskResponse>(`/api/tasks/${taskId}`),
  approveTask: (taskId: string, payload: ApproveTaskRequest) =>
    request<ApproveTaskResponse>(`/api/tasks/${taskId}/approve`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  disputeTask: (taskId: string, payload: DisputeTaskRequest) =>
    request<DisputeTaskResponse>(`/api/tasks/${taskId}/dispute`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  recordRuling: (taskId: string, payload: RulingTaskRequest) =>
    request<RulingTaskResponse>(`/api/tasks/${taskId}/ruling`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
