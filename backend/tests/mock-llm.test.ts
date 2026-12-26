import assert from "node:assert/strict";
import fs from "fs";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { SubtaskStatus, TaskStatus } from "../../shared/types";
import { runAgentPipeline } from "../src/agents/pipeline";
import { isMockLlmEnabled, mockLlmBlockedReason } from "../src/config";
import { taskOutputDir } from "../src/paths";
import { llmClient, setLlmClientForTests } from "../src/services/llm";
import { mockLlmResponse } from "../src/services/mock-llm";
import { taskStore } from "../src/store/memory";
import { CLIENT, installMocks, signedPlanBody, startTestServer } from "./helpers";

const HOST_KEYS = ["VERCEL", "RENDER", "RAILWAY_ENVIRONMENT", "FLY_APP_NAME", "DYNO", "K_SERVICE"];
const ENV_KEYS = [
  "MOCK_LLM",
  "NODE_ENV",
  "PUBLIC_BASE_URL",
  "FRONTEND_ORIGIN",
  "DATABASE_URL",
  "LLM_PROVIDER",
  "GEMINI_API_KEY",
  ...HOST_KEYS,
];

let savedEnv: Record<string, string | undefined>;

function restoreEnv() {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
}

function cleanEnv() {
  savedEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  for (const key of ENV_KEYS) delete process.env[key];
}

describe("MOCK_LLM switch", () => {
  beforeEach(cleanEnv);
  afterEach(restoreEnv);

  it("is off by default and on only for the word true", () => {
    assert.equal(isMockLlmEnabled(), false);
    for (const value of ["", "false", "0", "1", "yes"]) {
      process.env.MOCK_LLM = value;
      assert.equal(isMockLlmEnabled(), false, `"${value}" must not turn it on`);
    }
    process.env.MOCK_LLM = "true";
    assert.equal(isMockLlmEnabled(), true);
    process.env.PUBLIC_BASE_URL = "http://localhost:3001";
    process.env.FRONTEND_ORIGIN = "http://localhost:5173";
    process.env.DATABASE_URL = "postgres://user:pass@localhost:5432/agenttrust";
    assert.equal(isMockLlmEnabled(), true);
  });

  it("stays off in production, on hosted servers, and with public addresses", () => {
    process.env.MOCK_LLM = "true";
    const blocked: Array<[string, string]> = [
      ["NODE_ENV", "production"],
      ...HOST_KEYS.map((key): [string, string] => [key, "1"]),
      ["PUBLIC_BASE_URL", "https://demo.example.com"],
      ["PUBLIC_BASE_URL", "http://localhost.example.com"],
      ["FRONTEND_ORIGIN", "https://demo.example.com"],
      ["DATABASE_URL", "postgres://user:pass@db.example.com:5432/agenttrust"],
      ["DATABASE_URL", "not a url"],
    ];
    for (const [key, value] of blocked) {
      process.env[key] = value;
      assert.equal(isMockLlmEnabled(), false, `${key}=${value} must keep it off`);
      assert.ok(mockLlmBlockedReason());
      assert.ok(!mockLlmBlockedReason()!.includes("pass"), "the reason must not show the value");
      delete process.env[key];
    }
    assert.equal(isMockLlmEnabled(), true);
  });

  it("calls the real provider when it is blocked", async () => {
    setLlmClientForTests(null);
    process.env.MOCK_LLM = "true";
    process.env.NODE_ENV = "production";
    await assert.rejects(
      () => llmClient.completeJson("You are the AgentTrust Orchestrator.", "{}"),
      /will not invent a plan/
    );
  });

  it("refuses a prompt it does not know", async () => {
    await assert.rejects(() => mockLlmResponse("Something else", ""), /no answer for this prompt/);
  });

  it("never passes files from developer agents", async () => {
    const result = (await mockLlmResponse(
      "You are the AgentTrust Testing Agent.",
      JSON.stringify({ acceptanceCriteria: ["The report has 3 sources"] })
    )) as { criteria: Array<{ ok: boolean; detail: string }> };
    assert.equal(result.criteria[0].ok, false);
    assert.match(result.criteria[0].detail, /^TEST AI/);
  });
});

describe("TEST AI flow", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  const realFetch = globalThis.fetch;
  const outside: string[] = [];

  before(async () => {
    cleanEnv();
    installMocks();
    setLlmClientForTests(null);
    process.env.MOCK_LLM = "true";
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "must-not-be-used";
    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.startsWith("http://127.0.0.1:")) {
        outside.push(url);
        throw new Error("No outside call is allowed in this test");
      }
      return realFetch(input, init);
    }) as typeof fetch;
    server = await startTestServer();
  });

  after(async () => {
    globalThis.fetch = realFetch;
    await server.close();
    restoreEnv();
  });

  it("asks labelled questions", async () => {
    const result = await server.request("/api/tasks/clarify", {
      method: "POST",
      body: JSON.stringify({ description: "Make a coffee shop site" }),
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.needsClarification, true);
    assert.match(result.body.reason, /^TEST AI/);
    assert.equal(result.body.questions.length, 2);
    for (const item of result.body.questions) assert.match(item.question, /^TEST AI/);
  });

  it("plans, runs every agent, and labels all of it without an outside call", async () => {
    const criteria =
      "The gallery filter works.\nSubmitting the contact form shows a confirmation.\nZebras are purple.";
    const planned = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(
        await signedPlanBody({
          clientWallet: CLIENT,
          description: 'Make a site like https://example.com with <script>alert("x")</script>',
          budgetUsdc: "10000000",
          acceptanceCriteria: criteria,
        })
      ),
    });
    assert.equal(planned.status, 201);
    const { task } = planned.body;
    assert.ok(task.acceptanceCriteria.startsWith(criteria), "the client's list must not change");
    assert.equal(task.subtasks.length, 4);
    for (const subtask of task.subtasks) assert.match(subtask.description, /^TEST AI/);

    taskStore.set({ ...taskStore.get(task.id)!, status: TaskStatus.Funded });
    await runAgentPipeline(task.id);

    const done = taskStore.get(task.id)!;
    assert.notEqual(done.status, TaskStatus.Failed);
    for (const subtask of done.subtasks) {
      assert.equal(subtask.status, SubtaskStatus.Completed);
      assert.match(subtask.result!.summary, /^TEST AI/);
    }
    for (const deliverable of done.deliverables) assert.match(deliverable.summary, /^TEST AI/);
    const summaries = taskStore.getMessages(task.id).flatMap((message) => message.summary ?? []);
    assert.ok(summaries.length > 5);
    for (const summary of summaries) assert.match(summary, /^TEST AI/);

    const html = fs.readFileSync(`${taskOutputDir(task.id)}/index.html`, "utf8");
    assert.match(html, /TEST AI: this is a fixed sample site/);
    assert.ok(!html.includes("alert("), "the client's text must not become part of the page code");
    assert.deepEqual(outside, []);
  });
});
