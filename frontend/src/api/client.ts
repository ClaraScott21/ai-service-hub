import { saveTaskAccessToken, taskAccessHeaders } from "../lib/taskAccess";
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

async function request<T>(path: string, init?: RequestInit): Promise<{ body: T; headers: Headers }> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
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
  return { body: body as T, headers: response.headers };
}

async function requestBody<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request<T>(path, init)).body;
}

export const api = {
  health: () => requestBody<HealthResponse>("/api/health"),
  listAgents: () => requestBody<ListAgentsResponse>("/api/agents"),
  planTask: async (payload: PlanTaskRequest) => {
    const result = await request<PlanTaskResponse>("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    saveTaskAccessToken(result.body.task.id, result.headers.get("X-Task-Access-Token"));
    return result.body;
  },
  confirmFunded: (taskId: string, payload: ConfirmFundedRequest) =>
    requestBody<ConfirmFundedResponse>(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      headers: taskAccessHeaders(taskId),
      body: JSON.stringify(payload),
    }),
  getTask: (taskId: string) =>
    requestBody<GetTaskResponse>(`/api/tasks/${taskId}`, {
      headers: taskAccessHeaders(taskId),
    }),
  approveTask: (taskId: string, payload: ApproveTaskRequest) =>
    requestBody<ApproveTaskResponse>(`/api/tasks/${taskId}/approve`, {
      method: "POST",
      headers: taskAccessHeaders(taskId),
      body: JSON.stringify(payload),
    }),
  disputeTask: (taskId: string, payload: DisputeTaskRequest) =>
    requestBody<DisputeTaskResponse>(`/api/tasks/${taskId}/dispute`, {
      method: "POST",
      headers: taskAccessHeaders(taskId),
      body: JSON.stringify(payload),
    }),
  recordRuling: (taskId: string, payload: RulingTaskRequest) =>
    requestBody<RulingTaskResponse>(`/api/tasks/${taskId}/ruling`, {
      method: "POST",
      headers: taskAccessHeaders(taskId),
      body: JSON.stringify(payload),
    }),
};
