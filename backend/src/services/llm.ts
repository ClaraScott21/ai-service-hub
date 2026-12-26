import {
  getClaudeApiKey,
  getClaudeModel,
  getGeminiApiKey,
  getGeminiModel,
  getGrokApiKey,
  getGrokModel,
  getLlmProvider,
  isMockLlmEnabled,
} from "../config";
import { HttpError } from "../errors";
import { mockLlmResponse } from "./mock-llm";

export interface LlmClient {
  completeJson(system: string, user: string): Promise<unknown>;
}

let overrideClient: LlmClient | null = null;

export function setLlmClientForTests(client: LlmClient | null): void {
  overrideClient = client;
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
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new HttpError(502, "LLM_INVALID_JSON", "LLM response was not valid JSON");
  }
}

async function callClaude(system: string, user: string): Promise<unknown> {
  const apiKey = getClaudeApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "CLAUDE_API_KEY is not set in backend/.env");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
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

  if (!response.ok) {
    await response.text();
    throw new HttpError(502, "LLM_REQUEST_FAILED", "Claude API request failed", {
      status: response.status,
    });
  }

  const body = (await response.json()) as {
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

  const response = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: getGrokModel(),
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!response.ok) {
    await response.text();
    throw new HttpError(502, "LLM_REQUEST_FAILED", "Grok API request failed", {
      status: response.status,
    });
  }

  const body = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = body.choices?.[0]?.message?.content;
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", "Grok API returned no text");
  }
  return extractJson(text);
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

export function extractGeminiText(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const parts = (body as GeminiGenerateContentResponse).candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return undefined;
  const text = parts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
  return text ? text : undefined;
}

export function parseGeminiResponse(body: unknown): unknown {
  const text = extractGeminiText(body);
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", "Gemini API returned no text");
  }
  return extractJson(text);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RETRYABLE_GEMINI_STATUSES = new Set([429, 500, 502, 503, 504]);
const GEMINI_RETRY_DELAYS_MS = [4000, 8000, 12000];

async function callGemini(system: string, user: string): Promise<unknown> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "GEMINI_API_KEY is not set in backend/.env");
  }

  const model = getGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const payload = JSON.stringify({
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
      temperature: 0,
      responseMimeType: "application/json",
    },
  });

  let lastStatus = 0;
  for (let attempt = 0; attempt <= GEMINI_RETRY_DELAYS_MS.length; attempt += 1) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: payload,
    });

    if (response.ok) {
      return parseGeminiResponse(await response.json());
    }

    lastStatus = response.status;
    const errText = await response.text().catch(() => "");
    if (RETRYABLE_GEMINI_STATUSES.has(response.status) && attempt < GEMINI_RETRY_DELAYS_MS.length) {
      const waitMs = GEMINI_RETRY_DELAYS_MS[attempt];
      console.warn(`[llm] Gemini HTTP ${response.status} on ${model}; retrying in ${waitMs}ms...`);
      await sleep(waitMs);
      continue;
    }

    console.error(`[llm] Gemini HTTP ${response.status} on ${model}: ${errText.slice(0, 300)}`);
    throw new HttpError(502, "LLM_REQUEST_FAILED", `Gemini API request failed (HTTP ${response.status})`, {
      status: response.status,
    });
  }

  throw new HttpError(502, "LLM_REQUEST_FAILED", `Gemini API request failed (HTTP ${lastStatus})`, {
    status: lastStatus,
  });
}

export const llmClient: LlmClient = {
  async completeJson(system: string, user: string): Promise<unknown> {
    if (overrideClient) return overrideClient.completeJson(system, user);
    if (isMockLlmEnabled()) return mockLlmResponse(system, user);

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
