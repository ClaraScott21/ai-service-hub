import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { getGeminiModel, getLlmProvider } from "../src/config";
import { HttpError } from "../src/errors";
import {
  extractJson,
  llmClient,
  parseGeminiResponse,
  setLlmClientForTests,
} from "../src/services/llm";

const ENV_KEYS = [
  "LLM_PROVIDER",
  "CLAUDE_API_KEY",
  "GROK_API_KEY",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
] as const;

type EnvKey = (typeof ENV_KEYS)[number];

function snapshotEnv(): Record<EnvKey, string | undefined> {
  return {
    LLM_PROVIDER: process.env.LLM_PROVIDER,
    CLAUDE_API_KEY: process.env.CLAUDE_API_KEY,
    GROK_API_KEY: process.env.GROK_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  };
}

function restoreEnv(snapshot: Record<EnvKey, string | undefined>): void {
  for (const key of ENV_KEYS) {
    const value = snapshot[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function clearLlmEnv(): void {
  for (const key of ENV_KEYS) delete process.env[key];
}

function geminiBody(text: string) {
  return {
    candidates: [
      {
        content: {
          parts: [{ text }],
        },
      },
    ],
  };
}

describe("LLM provider selection", () => {
  let previous: Record<EnvKey, string | undefined>;

  beforeEach(() => {
    previous = snapshotEnv();
    clearLlmEnv();
  });

  afterEach(() => {
    restoreEnv(previous);
  });

  it("selects gemini when LLM_PROVIDER=gemini", () => {
    process.env.LLM_PROVIDER = "gemini";
    process.env.CLAUDE_API_KEY = "claude-key";
    process.env.GEMINI_API_KEY = "gemini-key";
    assert.equal(getLlmProvider(), "gemini");
  });

  it("auto-detects gemini when LLM_PROVIDER is omitted and only GEMINI_API_KEY is set", () => {
    process.env.GEMINI_API_KEY = "gemini-key";
    assert.equal(getLlmProvider(), "gemini");
  });

  it("keeps Claude and Grok auto-detect ahead of Gemini", () => {
    process.env.CLAUDE_API_KEY = "claude-key";
    process.env.GEMINI_API_KEY = "gemini-key";
    assert.equal(getLlmProvider(), "claude");

    delete process.env.CLAUDE_API_KEY;
    process.env.GROK_API_KEY = "grok-key";
    assert.equal(getLlmProvider(), "grok");
  });

  it("returns null when no provider key is configured", () => {
    assert.equal(getLlmProvider(), null);
  });

  it("defaults GEMINI_MODEL to gemini-3.5-flash-lite", () => {
    assert.equal(getGeminiModel(), "gemini-3.5-flash-lite");
    process.env.GEMINI_MODEL = "gemini-2.5-pro";
    assert.equal(getGeminiModel(), "gemini-2.5-pro");
  });
});

describe("Gemini response parsing", () => {
  it("parses JSON from a generateContent candidate", () => {
    const parsed = parseGeminiResponse(
      geminiBody('{"summary":"Build a shoe store","selectedAgents":["frontend_agent"]}')
    );
    assert.deepEqual(parsed, {
      summary: "Build a shoe store",
      selectedAgents: ["frontend_agent"],
    });
  });

  it("extracts fenced JSON from Gemini text", () => {
    const parsed = parseGeminiResponse(
      geminiBody('```json\n{"summary":"ok","subtasks":[]}\n```')
    );
    assert.deepEqual(parsed, { summary: "ok", subtasks: [] });
  });

  it("joins multiple Gemini text parts before parsing", () => {
    const parsed = parseGeminiResponse({
      candidates: [
        {
          content: {
            parts: [{ text: '{"summary":' }, { text: '"joined"}' }],
          },
        },
      ],
    });
    assert.deepEqual(parsed, { summary: "joined" });
  });

  it("rejects an empty Gemini response", () => {
    assert.throws(
      () => parseGeminiResponse({ candidates: [{ content: { parts: [] } }] }),
      (error: unknown) =>
        error instanceof HttpError && error.status === 502 && error.code === "LLM_EMPTY_RESPONSE"
    );
  });

  it("rejects non-JSON Gemini text", () => {
    assert.throws(
      () => extractJson("not json"),
      (error: unknown) =>
        error instanceof HttpError && error.status === 502 && error.code === "LLM_INVALID_JSON"
    );
  });
});

describe("Gemini generateContent client", () => {
  let previous: Record<EnvKey, string | undefined>;
  let originalFetch: typeof fetch;

  beforeEach(() => {
    previous = snapshotEnv();
    clearLlmEnv();
    originalFetch = globalThis.fetch;
    setLlmClientForTests(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    restoreEnv(previous);
    setLlmClientForTests(null);
  });

  it("returns 503 LLM_NOT_CONFIGURED when no provider key is set", async () => {
    await assert.rejects(
      () => llmClient.completeJson("system", "user"),
      (error: unknown) =>
        error instanceof HttpError && error.status === 503 && error.code === "LLM_NOT_CONFIGURED"
    );
  });

  it("returns 503 when LLM_PROVIDER=gemini and GEMINI_API_KEY is missing", async () => {
    process.env.LLM_PROVIDER = "gemini";
    await assert.rejects(
      () => llmClient.completeJson("system", "user"),
      (error: unknown) =>
        error instanceof HttpError &&
        error.status === 503 &&
        error.code === "LLM_NOT_CONFIGURED" &&
        error.message.includes("GEMINI_API_KEY")
    );
  });

  it("calls the official Gemini generateContent API and parses JSON", async () => {
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    const calls: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify(geminiBody('{"summary":"planned","selectedAgents":["testing_agent"]}')), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const result = await llmClient.completeJson("orchestrator system", "plan this task");

    assert.deepEqual(result, { summary: "planned", selectedAgents: ["testing_agent"] });
    assert.equal(calls.length, 1);
    assert.equal(
      calls[0].url,
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
    );
    const headers = new Headers(calls[0].init?.headers);
    assert.equal(headers.get("x-goog-api-key"), "test-gemini-key");
    assert.equal(headers.get("content-type"), "application/json");

    const payload = JSON.parse(String(calls[0].init?.body));
    assert.equal(payload.generationConfig.responseMimeType, "application/json");
    assert.equal(payload.systemInstruction.parts[0].text, "orchestrator system");
    assert.equal(payload.contents[0].parts[0].text, "plan this task");
  });

  it("uses GEMINI_MODEL when set", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.GEMINI_MODEL = "gemini-2.5-pro";

    let requestedUrl = "";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify(geminiBody('{"ok":true}')), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const result = await llmClient.completeJson("system", "user");
    assert.deepEqual(result, { ok: true });
    assert.equal(
      requestedUrl,
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent"
    );
  });
});
