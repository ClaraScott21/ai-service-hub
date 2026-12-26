import { API_BASE, ApiRequestError } from "../../api/client";

export type ClarifyOption = {
  title: string;
  description: string;
};

export type ClarifyQuestion = {
  id: string;
  question: string;
  multiSelect: boolean;
  options: ClarifyOption[];
};

export type ClarifyAnswers = Record<string, string>;

export type ClarifyTaskRequest = {
  description: string;
  acceptanceCriteria?: string;
};

export type ClarifyTaskResponse = {
  needsClarification: boolean;
  reason?: string;
  questions: ClarifyQuestion[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function parseOption(value: unknown): ClarifyOption | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.title !== "string" || typeof record.description !== "string") return null;
  const title = record.title.trim();
  const description = record.description.trim();
  if (!title || !description) return null;
  return { title, description };
}

function parseQuestion(value: unknown, index: number): ClarifyQuestion | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.question !== "string" || !record.question.trim()) return null;
  if (!Array.isArray(record.options)) return null;
  const options = record.options.map(parseOption).filter((option): option is ClarifyOption => option !== null);
  if (options.length < 2) return null;
  const id =
    typeof record.id === "string" && record.id.trim() ? record.id.trim() : `q${index + 1}`;
  return {
    id,
    question: record.question.trim(),
    multiSelect: record.multiSelect === true,
    options: options.slice(0, 4),
  };
}

export function parseClarifyResponse(body: unknown): ClarifyTaskResponse {
  const record = asRecord(body);
  if (!record) {
    throw new ApiRequestError("Clarify response was not valid JSON", "INVALID_CLARIFY_RESPONSE");
  }
  const questions = Array.isArray(record.questions)
    ? record.questions
        .map((question, index) => parseQuestion(question, index))
        .filter((question): question is ClarifyQuestion => question !== null)
        .slice(0, 3)
    : [];
  const needsClarification = record.needsClarification === true && questions.length > 0;
  return {
    needsClarification,
    reason: typeof record.reason === "string" ? record.reason : undefined,
    questions: needsClarification ? questions : [],
  };
}

export async function clarifyTask(payload: ClarifyTaskRequest): Promise<ClarifyTaskResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/tasks/clarify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: payload.description,
        acceptanceCriteria: payload.acceptanceCriteria,
      }),
    });
  } catch {
    throw new ApiRequestError(
      `Cannot reach the backend at ${API_BASE || "this origin"}. Check that it is running.`,
      "NETWORK_ERROR"
    );
  }

  const body = (await response.json().catch(() => null)) as
    | ClarifyTaskResponse
    | { error?: string; code?: string; details?: unknown }
    | null;
  if (!response.ok || body === null) {
    const apiError = (body ?? {}) as { error?: string; code?: string; details?: unknown };
    throw new ApiRequestError(
      apiError.error || `Request failed: ${response.status}`,
      apiError.code || "UNKNOWN",
      apiError.details
    );
  }
  return parseClarifyResponse(body);
}
