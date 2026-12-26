import type {
  ApiError,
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

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

/** An error from the backend, with its code (for example "LLM_NOT_CONFIGURED"). */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
      ...init,
    });
  } catch {
    throw new ApiRequestError(
      `Cannot reach the backend at ${API_BASE || "this origin"}. Check that it is running.`,
      "NETWORK_ERROR"
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const body = (await response.json().catch(() => null)) as T | Partial<ApiError> | null;
  if (!response.ok || body === null) {
    const apiError = (body ?? {}) as Partial<ApiError>;
    const fallback = contentType.includes("text/html")
      ? "The backend did not return JSON."
      : `Request failed: ${response.status}`;
    throw new ApiRequestError(
      apiError.error || fallback,
      apiError.code || "UNKNOWN",
      apiError.details
    );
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
  getTask: (taskId: string, clientWallet: string) =>
    request<GetTaskResponse>(
      `/api/tasks/${taskId}?clientWallet=${encodeURIComponent(clientWallet)}`
    ),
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
