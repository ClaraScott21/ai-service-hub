import {
  getClaudeApiKey,
  getClaudeModel,
  getGeminiApiKey,
  getGeminiModel,
  getGrokApiKey,
  getGrokModel,
  getLlmProvider,
} from "../config";
import { HttpError } from "../errors";

export interface LlmClient {
  completeJson(system: string, user: string): Promise<unknown>;
}

const LLM_MAX_ATTEMPTS = 4;
const TRANSIENT_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504, 529]);
const MAX_ERROR_REASON_CHARS = 300;
const MAX_RETRY_DELAY_MS = 8_000;
const MAX_RETRY_AFTER_MS = 15_000;

let overrideClient: LlmClient | null = null;
let retryDelayOverrideMs: number | null = null;

export function setLlmClientForTests(client: LlmClient | null): void {
  overrideClient = client;
}

export function setLlmRetryDelayForTests(delayMs: number | null): void {
  retryDelayOverrideMs = delayMs;
}

export function isTransientLlmStatus(status: number): boolean {
  return TRANSIENT_HTTP_STATUSES.has(status);
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const dateMs = Date.parse(value);
  if (!Number.isNaN(dateMs)) return Math.max(0, dateMs - Date.now());
  return null;
}

export function llmRetryDelayMs(attemptIndex: number, retryAfterHeader: string | null = null): number {
  if (retryDelayOverrideMs !== null) return retryDelayOverrideMs;
  if (process.env.NODE_TEST_CONTEXT) return 0;
  const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
  if (retryAfterMs !== null) return Math.min(retryAfterMs, MAX_RETRY_AFTER_MS);
  const backoff = 400 * 2 ** attemptIndex;
  const jitter = Math.floor(Math.random() * 150);
  return Math.min(backoff + jitter, MAX_RETRY_DELAY_MS);
}

function redactSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{8,}/g, "[redacted]")
    .replace(/sk-ant-[0-9A-Za-z_-]{8,}/g, "[redacted]")
    .replace(/sk-[0-9A-Za-z_-]{8,}/g, "[redacted]")
    .replace(/xai-[0-9A-Za-z_-]{8,}/g, "[redacted]")
    .replace(/Bearer\s+[0-9A-Za-z._\-]+/gi, "Bearer [redacted]");
}

function clipReason(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= MAX_ERROR_REASON_CHARS) return collapsed;
  return `${collapsed.slice(0, MAX_ERROR_REASON_CHARS - 1)}…`;
}

export function summarizeLlmHttpError(
  providerLabel: string,
  status: number,
  bodyText: string
): { message: string; details: { status: number; providerStatus?: string; reason?: string } } {
  const trimmed = redactSecrets(bodyText).trim();
  let reason = "";
  let providerStatus = "";

  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: unknown; status?: unknown; type?: unknown; code?: unknown };
        message?: unknown;
      };
      if (typeof parsed.error?.message === "string") reason = parsed.error.message;
      else if (typeof parsed.message === "string") reason = parsed.message;
      if (typeof parsed.error?.status === "string") providerStatus = parsed.error.status;
      else if (typeof parsed.error?.type === "string") providerStatus = parsed.error.type;
    } catch {
      reason = trimmed;
    }
  }

  reason = clipReason(reason);
  const parts = [`${providerLabel} API request failed`, `HTTP ${status}`];
  if (providerStatus) parts.push(providerStatus);
  if (reason) parts.push(reason);

  return {
    message: parts.join(": "),
    details: {
      status,
      ...(providerStatus ? { providerStatus } : {}),
      ...(reason ? { reason } : {}),
    },
  };
}

function networkErrorMessage(providerLabel: string, error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  return `${providerLabel} API request failed: network error: ${clipReason(redactSecrets(detail))}`;
}

async function readResponseText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

async function fetchLlmResponse(
  providerLabel: string,
  url: string,
  init: RequestInit
): Promise<Response> {
  let lastError: HttpError | null = null;

  for (let attempt = 0; attempt < LLM_MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, init);
      if (response.ok) return response;

      const bodyText = await readResponseText(response);
      const summarized = summarizeLlmHttpError(providerLabel, response.status, bodyText);
      lastError = new HttpError(502, "LLM_REQUEST_FAILED", summarized.message, summarized.details);

      const canRetry = isTransientLlmStatus(response.status) && attempt < LLM_MAX_ATTEMPTS - 1;
      if (!canRetry) throw lastError;
      await sleep(llmRetryDelayMs(attempt, response.headers.get("retry-after")));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      lastError = new HttpError(502, "LLM_REQUEST_FAILED", networkErrorMessage(providerLabel, error), {
        network: true,
      });
      if (attempt >= LLM_MAX_ATTEMPTS - 1) throw lastError;
      await sleep(llmRetryDelayMs(attempt));
    }
  }

  throw lastError || new HttpError(502, "LLM_REQUEST_FAILED", `${providerLabel} API request failed`);
}

async function readJsonBody(providerLabel: string, response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new HttpError(502, "LLM_INVALID_JSON", `${providerLabel} API returned a non-JSON body`);
  }
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        throw new HttpError(502, "LLM_INVALID_JSON", "LLM response was not valid JSON");
      }
    }
    throw new HttpError(502, "LLM_INVALID_JSON", "LLM response was not valid JSON");
  }
}

async function callClaude(system: string, user: string): Promise<unknown> {
  const apiKey = getClaudeApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "CLAUDE_API_KEY is not set in backend/.env");
  }

  const response = await fetchLlmResponse("Claude", "https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: getClaudeModel(),
      max_tokens: 16000,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });

  const body = (await readJsonBody("Claude", response)) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const text = body.content?.find((part) => part.type === "text")?.text;
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", "Claude API returned no text");
  }
  return extractJson(text);
}

async function callGrok(system: string, user: string): Promise<unknown> {
  const apiKey = getGrokApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "GROK_API_KEY is not set in backend/.env");
  }

  const response = await fetchLlmResponse("Grok", "https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: getGrokModel(),
      temperature: 0,
      max_tokens: 16000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  const body = (await readJsonBody("Grok", response)) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = body.choices?.[0]?.message?.content;
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", "Grok API returned no text");
  }
  return extractJson(text);
}

interface GeminiGenerateContentResponse {
  promptFeedback?: { blockReason?: string };
  candidates?: Array<{
    finishReason?: string;
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
}

export function extractGeminiText(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const parts = (body as GeminiGenerateContentResponse).candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return undefined;
  const text = parts
    .filter((part) => part?.thought !== true)
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
  return text ? text : undefined;
}

function geminiEmptyResponseMessage(body: unknown): string {
  if (!body || typeof body !== "object") return "Gemini API returned no text";
  const parsed = body as GeminiGenerateContentResponse;
  const finishReason = parsed.candidates?.[0]?.finishReason;
  const blockReason = parsed.promptFeedback?.blockReason;
  if (blockReason) return `Gemini API returned no text (blocked: ${blockReason})`;
  if (finishReason && finishReason !== "STOP") {
    return `Gemini API returned no text (finishReason: ${finishReason})`;
  }
  return "Gemini API returned no text";
}

export function parseGeminiResponse(body: unknown): unknown {
  const text = extractGeminiText(body);
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", geminiEmptyResponseMessage(body));
  }
  return extractJson(text);
}

async function callGemini(system: string, user: string): Promise<unknown> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "GEMINI_API_KEY is not set in backend/.env");
  }

  const model = getGeminiModel();
  const response = await fetchLlmResponse(
    "Gemini",
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: system }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: user }],
          },
        ],
        generationConfig: {
          // Gemini 3.x ignores temperature; keep JSON mode and a large output budget
          // so agent deliverables are less likely to truncate mid-object.
          responseMimeType: "application/json",
          maxOutputTokens: 32768,
        },
      }),
    }
  );

  return parseGeminiResponse(await readJsonBody("Gemini", response));
}

export const llmClient: LlmClient = {
  async completeJson(system: string, user: string): Promise<unknown> {
    if (overrideClient) return overrideClient.completeJson(system, user);

    const provider = getLlmProvider();
    if (!provider) {
      throw new HttpError(
        503,
        "LLM_NOT_CONFIGURED",
        "Set CLAUDE_API_KEY, GROK_API_KEY, or GEMINI_API_KEY in backend/.env. The Orchestrator will not invent a plan."
      );
    }
    if (provider === "claude") return callClaude(system, user);
    if (provider === "gemini") return callGemini(system, user);
    return callGrok(system, user);
  },
};
