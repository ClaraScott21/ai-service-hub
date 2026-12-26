import {
  getClaudeApiKey,
  getClaudeModel,
  getGrokApiKey,
  getGrokModel,
  getLlmProvider,
} from "../config";
import { HttpError } from "../errors";

export interface LlmClient {
  completeJson(system: string, user: string): Promise<unknown>;
}

let overrideClient: LlmClient | null = null;

export function setLlmClientForTests(client: LlmClient | null): void {
  overrideClient = client;
}

function extractJson(text: string): unknown {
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
      max_tokens: 2000,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new HttpError(502, "LLM_REQUEST_FAILED", "Claude API request failed", {
      status: response.status,
      details: details.slice(0, 500),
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
    const details = await response.text();
    throw new HttpError(502, "LLM_REQUEST_FAILED", "Grok API request failed", {
      status: response.status,
      details: details.slice(0, 500),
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

export const llmClient: LlmClient = {
  async completeJson(system: string, user: string): Promise<unknown> {
    if (overrideClient) return overrideClient.completeJson(system, user);

    const provider = getLlmProvider();
    if (!provider) {
      throw new HttpError(
        503,
        "LLM_NOT_CONFIGURED",
        "Set CLAUDE_API_KEY or GROK_API_KEY in backend/.env. The Orchestrator will not invent a plan."
      );
    }
    if (provider === "claude") return callClaude(system, user);
    return callGrok(system, user);
  },
};
