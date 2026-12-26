import assert from "node:assert/strict";
import fs from "fs";
import { afterEach, describe, it } from "node:test";
import { runBackendAgent } from "../src/agents/backend-agent";
import { runFrontendAgent } from "../src/agents/frontend";
import { runAgentPipeline } from "../src/agents/pipeline";
import { verifyGeneratedSiteOnDisk } from "../src/agents/testing";
import { HttpError } from "../src/errors";
import { taskOutputDir } from "../src/paths";
import { setLlmClientForTests, setLlmRetryDelayForTests } from "../src/services/llm";
import { taskStore } from "../src/store/memory";
import { TaskStatus } from "../../shared/types";
import { installMocks, seedTask } from "./helpers";
import { createDispatchingLlm } from "./mock-site-llm";
import { mockPlan } from "./helpers";

const ENV_KEYS = ["LLM_PROVIDER", "CLAUDE_API_KEY", "GROK_API_KEY", "GEMINI_API_KEY"] as const;

function snapshotEnv() {
  return Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]])) as Record<
    (typeof ENV_KEYS)[number],
    string | undefined
  >;
}

function restoreEnv(snapshot: Record<(typeof ENV_KEYS)[number], string | undefined>) {
  for (const key of ENV_KEYS) {
    const value = snapshot[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe("custom website generation", () => {
  afterEach(() => {
    setLlmClientForTests(null);
  });

  it("generates a coffee shop site from a non-shoe prompt and passes verification", async () => {
    installMocks();
    const taskId = "task_coffee-shop";
    seedTask(taskId, {
      description: "Build a specialty coffee shop website with menu, cart, and order confirmation",
      acceptanceCriteria:
        "The menu lists each coffee item with its name and price. Cart updates quantity. Checkout shows an order confirmation.",
    });

    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);
    const report = verifyGeneratedSiteOnDisk(taskId);
    const root = taskOutputDir(taskId);

    assert.equal(report.passed, true);
    for (const file of ["index.html", "app.js", "styles.css", "logo.svg", "design-tokens.json", "data.json", "store.js"]) {
      const full = `${root}/${file}`;
      assert.equal(fs.existsSync(full), true, `${file} should exist`);
      assert.ok(fs.statSync(full).size > 0, `${file} should be non-empty`);
    }

    const html = fs.readFileSync(`${root}/index.html`, "utf8");
    const data = fs.readFileSync(`${root}/data.json`, "utf8");
    const tokens = fs.readFileSync(`${root}/design-tokens.json`, "utf8");
    assert.match(html, /Harbor Roast/);
    assert.match(data, /Harbor Espresso/);
    assert.match(tokens, /Harbor Roast/);
    assert.doesNotMatch(html, /Stride Market/);
    assert.doesNotMatch(data, /Stride One/);
    assert.ok(report.checks.some((check) => check.name === "ecommerce-cart" && check.ok));
    assert.ok(report.checks.some((check) => check.name === "ecommerce-checkout" && check.ok));
  });

  it("generates a photographer portfolio with gallery filters and a contact form", async () => {
    installMocks();
    const taskId = "task_photo-portfolio";
    seedTask(taskId, {
      description: "Build a photographer portfolio with gallery filter and contact form",
      acceptanceCriteria:
        "The gallery filter shows matching photographs. Submitting the contact form displays a confirmation message.",
    });

    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);
    const report = verifyGeneratedSiteOnDisk(taskId);
    const root = taskOutputDir(taskId);
    const html = fs.readFileSync(`${root}/index.html`, "utf8");
    const data = fs.readFileSync(`${root}/data.json`, "utf8");

    assert.equal(report.passed, true);
    assert.match(html, /Lumen Studio/);
    assert.match(html, /gallery|filter|contact/i);
    assert.match(data, /Studio Portrait/);
    assert.doesNotMatch(html, /Stride Market/);
    assert.equal(
      report.checks.some((check) => check.name === "ecommerce-cart"),
      false
    );
    assert.ok(report.checks.some((check) => check.name === "filter-or-search" && check.ok));
    assert.ok(report.checks.some((check) => check.name === "form-handlers" && check.ok));
  });

  it("fails verification honestly when JavaScript is broken or files are missing", async () => {
    installMocks();
    const taskId = "task_broken-js";
    seedTask(taskId);
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);

    fs.writeFileSync(`${taskOutputDir(taskId)}/app.js`, "function broken( {");
    const broken = verifyGeneratedSiteOnDisk(taskId);
    assert.equal(broken.passed, false);
    assert.ok(broken.checks.some((check) => check.name === "js-syntax:app.js" && !check.ok));

    fs.unlinkSync(`${taskOutputDir(taskId)}/logo.svg`);
    const missing = verifyGeneratedSiteOnDisk(taskId);
    assert.equal(missing.passed, false);
    assert.ok(missing.checks.some((check) => check.name === "file:logo.svg" && !check.ok));
  });

  it("fails the pipeline honestly when the LLM is not configured", async () => {
    const previous = snapshotEnv();
    installMocks();
    setLlmClientForTests(null);
    for (const key of ENV_KEYS) delete process.env[key];

    const taskId = "task_llm-missing";
    seedTask(taskId, {
      description: "Build a neighborhood bakery website with a pastry menu",
      acceptanceCriteria: "The pastry menu lists each item with its name.",
      status: TaskStatus.Funded,
    });

    await assert.rejects(
      () => runAgentPipeline(taskId),
      (error: unknown) =>
        error instanceof HttpError && error.status === 503 && error.code === "LLM_NOT_CONFIGURED"
    );

    const task = taskStore.get(taskId);
    assert.equal(task?.status, TaskStatus.Failed);
    const root = taskOutputDir(taskId);
    if (fs.existsSync(`${root}/index.html`)) {
      const html = fs.readFileSync(`${root}/index.html`, "utf8");
      assert.doesNotMatch(html, /Stride Market|shoe store/i);
    }
    assert.equal(fs.existsSync(`${root}/data.json`), false);

    restoreEnv(previous);
    installMocks();
  });

  it("records the Gemini HTTP status when a funded pipeline call fails", async () => {
    const previous = snapshotEnv();
    const originalFetch = globalThis.fetch;
    installMocks();
    setLlmClientForTests(null);
    setLlmRetryDelayForTests(0);
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 429,
            message: "Quota exceeded for gemini-3.5-flash-lite",
            status: "RESOURCE_EXHAUSTED",
          },
        }),
        { status: 429, headers: { "content-type": "application/json" } }
      )) as typeof fetch;

    const taskId = "task_gemini-http-fail";
    seedTask(taskId, {
      description: "Build me an online shoe store with product listings, a shopping cart, and checkout.",
      status: TaskStatus.Funded,
    });

    try {
      await assert.rejects(
        () => runAgentPipeline(taskId),
        (error: unknown) =>
          error instanceof HttpError &&
          error.code === "LLM_REQUEST_FAILED" &&
          error.message.includes("HTTP 429") &&
          error.message.includes("RESOURCE_EXHAUSTED")
      );

      const task = taskStore.get(taskId);
      assert.equal(task?.status, TaskStatus.Failed);
      const failed = taskStore
        .getMessages(taskId)
        .find((message) => message.action === "pipeline_failed" && message.status === "failed");
      assert.ok(failed?.summary?.includes("HTTP 429"));
      assert.ok(failed?.summary?.includes("Quota exceeded for gemini-3.5-flash-lite"));
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv(previous);
      setLlmRetryDelayForTests(null);
      installMocks();
    }
  });

  it("fails the pipeline honestly when the LLM returns invalid output", async () => {
    installMocks({
      llm: {
        async completeJson(system: string) {
          if (system.includes("AgentTrust Orchestrator")) return mockPlan;
          return { unexpected: true };
        },
      },
    });

    const taskId = "task_llm-invalid";
    seedTask(taskId, { status: TaskStatus.Funded });

    await assert.rejects(
      () => runAgentPipeline(taskId),
      (error: unknown) => error instanceof HttpError && error.code === "LLM_INVALID_OUTPUT"
    );
    assert.equal(taskStore.get(taskId)?.status, TaskStatus.Failed);
    assert.equal(fs.existsSync(`${taskOutputDir(taskId)}/index.html`), false);
  });

  it("uses the injectable mock LLM rather than live network calls", async () => {
    const calls: string[] = [];
    installMocks({
      llm: {
        async completeJson(system: string, user: string) {
          calls.push(system);
          return createDispatchingLlm(mockPlan).completeJson(system, user);
        },
      },
    });
    const taskId = "task_mock-llm";
    seedTask(taskId);
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);
    assert.ok(calls.some((system) => system.includes("Design Agent")));
    assert.ok(calls.some((system) => system.includes("Backend Agent")));
    assert.ok(calls.some((system) => system.includes("Frontend Agent")));
  });
});
