import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { getGeminiModel, getLlmProvider } from "../src/config";
import { HttpError } from "../src/errors";
import {
  extractGeminiText,
  extractJson,
  llmClient,
  parseGeminiResponse,
  setLlmClientForTests,
  setLlmRetryDelayForTests,
  summarizeLlmHttpError,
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

  it("skips Gemini thought parts so reasoning text cannot break JSON parsing", () => {
    const body = {
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: "I will draft a shoe catalog next." },
              { text: '{"summary":"ok"}' },
            ],
          },
        },
      ],
    };
    assert.equal(extractGeminiText(body), '{"summary":"ok"}');
    assert.deepEqual(parseGeminiResponse(body), { summary: "ok" });
  });

  it("includes Gemini finishReason when the model returns no text", () => {
    assert.throws(
      () =>
        parseGeminiResponse({
          candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [] } }],
        }),
      (error: unknown) =>
        error instanceof HttpError &&
        error.code === "LLM_EMPTY_RESPONSE" &&
        error.message.includes("MAX_TOKENS")
    );
  });

  it("rejects non-JSON Gemini text", () => {
    assert.throws(
      () => extractJson("not json"),
      (error: unknown) =>
        error instanceof HttpError && error.status === 502 && error.code === "LLM_INVALID_JSON"
    );
  });

  it("wraps a truncated JSON object as LLM_INVALID_JSON instead of a raw SyntaxError", () => {
    assert.throws(
      () => extractJson('prefix {"summary":'),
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
    setLlmRetryDelayForTests(0);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    restoreEnv(previous);
    setLlmClientForTests(null);
    setLlmRetryDelayForTests(null);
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

  it("retries Gemini after a transient 429 and then parses the successful JSON", async () => {
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(
          JSON.stringify({
            error: {
              code: 429,
              message: "Resource has been exhausted (e.g. check quota).",
              status: "RESOURCE_EXHAUSTED",
            },
          }),
          { status: 429, headers: { "content-type": "application/json", "retry-after": "0" } }
        );
      }
      return new Response(JSON.stringify(geminiBody('{"ok":true}')), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const result = await llmClient.completeJson("system", "user");
    assert.deepEqual(result, { ok: true });
    assert.equal(calls, 2);
  });

  it("retries Gemini after a 503 and a network blip", async () => {
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      if (calls === 2) {
        throw new TypeError("fetch failed");
      }
      return new Response(JSON.stringify(geminiBody('{"retried":true}')), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const result = await llmClient.completeJson("system", "user");
    assert.deepEqual(result, { retried: true });
    assert.equal(calls, 3);
  });

  it("does not retry a Gemini 400 and reports the provider status and reason", async () => {
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          error: {
            code: 400,
            message: "Penalty is not enabled for this model",
            status: "INVALID_ARGUMENT",
          },
        }),
        { status: 400, headers: { "content-type": "application/json" } }
      );
    }) as typeof fetch;

    await assert.rejects(
      () => llmClient.completeJson("system", "user"),
      (error: unknown) =>
        error instanceof HttpError &&
        error.status === 502 &&
        error.code === "LLM_REQUEST_FAILED" &&
        error.message.includes("HTTP 400") &&
        error.message.includes("INVALID_ARGUMENT") &&
        error.message.includes("Penalty is not enabled for this model")
    );
    assert.equal(calls, 1);
  });

  it("reports the Gemini status and reason after transient retries are exhausted", async () => {
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          error: {
            code: 429,
            message: "Quota exceeded for gemini-3.5-flash-lite",
            status: "RESOURCE_EXHAUSTED",
          },
        }),
        { status: 429, headers: { "content-type": "application/json" } }
      );
    }) as typeof fetch;

    await assert.rejects(
      () => llmClient.completeJson("system", "user"),
      (error: unknown) =>
        error instanceof HttpError &&
        error.code === "LLM_REQUEST_FAILED" &&
        error.message.includes("Gemini API request failed") &&
        error.message.includes("HTTP 429") &&
        error.message.includes("RESOURCE_EXHAUSTED") &&
        error.message.includes("Quota exceeded for gemini-3.5-flash-lite") &&
        !error.message.includes("test-gemini-key")
    );
    assert.equal(calls, 4);
  });

  it("redacts API keys if a provider error body echoes them", () => {
    const summarized = summarizeLlmHttpError(
      "Gemini",
      403,
      JSON.stringify({
        error: {
          message: "API key not valid: AIzaSyDummyKeyValue1234567890",
          status: "PERMISSION_DENIED",
        },
      })
    );
    assert.match(summarized.message, /HTTP 403/);
    assert.match(summarized.message, /PERMISSION_DENIED/);
    assert.doesNotMatch(summarized.message, /AIzaSyDummyKeyValue1234567890/);
    assert.match(summarized.message, /\[redacted\]/);
  });

  it("retries Claude and Grok on transient HTTP failures", async () => {
    process.env.LLM_PROVIDER = "claude";
    process.env.CLAUDE_API_KEY = "claude-key";

    let claudeCalls = 0;
    globalThis.fetch = (async () => {
      claudeCalls += 1;
      if (claudeCalls === 1) {
        return new Response(JSON.stringify({ error: { type: "overloaded_error", message: "Overloaded" } }), {
          status: 529,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ content: [{ type: "text", text: '{"provider":"claude"}' }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    assert.deepEqual(await llmClient.completeJson("system", "user"), { provider: "claude" });
    assert.equal(claudeCalls, 2);

    process.env.LLM_PROVIDER = "grok";
    process.env.GROK_API_KEY = "grok-key";
    let grokCalls = 0;
    globalThis.fetch = (async () => {
      grokCalls += 1;
      if (grokCalls === 1) {
        return new Response("rate limited", { status: 429 });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"provider":"grok"}' } }] }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }) as typeof fetch;

    assert.deepEqual(await llmClient.completeJson("system", "user"), { provider: "grok" });
    assert.equal(grokCalls, 2);
  });
});
