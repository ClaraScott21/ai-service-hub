import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, describe, it } from "node:test";
import { runBackendAgent } from "../src/agents/backend-agent";
import { parseDesignAgentOutput, requirePalette, runDesignAgent } from "../src/agents/design";
import { runFrontendAgent } from "../src/agents/frontend";
import { completeValidatedJson } from "../src/agents/llm-retry";
import { runAgentPipeline } from "../src/agents/pipeline";
import { normalizeHexColor, sanitizeCss, sanitizeHtml } from "../src/agents/site-validate";
import { HttpError } from "../src/errors";
import { taskOutputDir } from "../src/paths";
import { setLlmClientForTests } from "../src/services/llm";
import { taskStore } from "../src/store/memory";
import { TaskStatus } from "../../shared/types";
import { installMocks, mockPlan, seedTask } from "./helpers";
import { createDispatchingLlm, siteLlmResponse } from "./mock-site-llm";

const VALID_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" role="img" aria-label="Harbor Roast logo">
  <rect width="240" height="64" rx="12" fill="#0f172a"/>
  <circle cx="32" cy="32" r="14" fill="#0f766e"/>
  <text x="56" y="40" font-family="Georgia, serif" font-size="20" fill="#f8fafc">Harbor Roast</text>
</svg>`;

function validDesignPayload(overrides: Record<string, unknown> = {}) {
  return {
    brandName: "Harbor Roast",
    tagline: "Specialty coffee, roasted for the neighborhood.",
    palette: {
      ink: "#0f172a",
      accent: "#0f766e",
      background: "#f8fafc",
      card: "#ffffff",
      muted: "#475569",
    },
    stylesCss: "body { margin: 0; font-family: Georgia, serif; color: #0f172a; }",
    logoSvg: VALID_LOGO,
    ...overrides,
  };
}

describe("CSS and HTML sanitization", () => {
  it("strips remote Google Fonts @import rules from stylesCss", () => {
    const css = `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap');
@import "https://fonts.googleapis.com/css?family=Roboto";
body { font-family: Georgia, serif; background: url("https://fonts.gstatic.com/s/inter.woff2"); }`;
    const sanitized = sanitizeCss(css);
    assert.doesNotMatch(sanitized, /fonts\.googleapis\.com/);
    assert.doesNotMatch(sanitized, /fonts\.gstatic\.com/);
    assert.doesNotMatch(sanitized, /@import/);
    assert.match(sanitized, /font-family: Georgia, serif/);
  });

  it("strips external URLs that appear only in CSS comments", () => {
    const css = `/* Fonts from https://fonts.google.com/specimen/Inter */
body { color: #0f172a; }`;
    const sanitized = sanitizeCss(css);
    assert.doesNotMatch(sanitized, /https?:\/\//);
    assert.match(sanitized, /color: #0f172a/);
  });

  it("strips Google Fonts link tags from index.html", () => {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="./styles.css">
</head>
<body></body>
</html>`;
    const sanitized = sanitizeHtml(html);
    assert.doesNotMatch(sanitized, /fonts\.googleapis\.com/);
    assert.doesNotMatch(sanitized, /fonts\.gstatic\.com/);
    assert.match(sanitized, /href="\.\/styles\.css"/);
  });
});

describe("palette hex normalization", () => {
  it("trims whitespace and keeps 3-digit and 6-digit hex colors", () => {
    assert.equal(normalizeHexColor("  #0f172a  "), "#0f172a");
    assert.equal(normalizeHexColor("#fff"), "#fff");
  });

  it("trims an 8-digit hex alpha suffix to 6 digits", () => {
    assert.equal(normalizeHexColor("#0f172aff"), "#0f172a");
    const palette = requirePalette({
      ink: " #0f172aff ",
      accent: "#0f766eaa",
      background: "#f8fafc",
      card: "#ffffff",
      muted: "#475569",
    });
    assert.equal(palette.ink, "#0f172a");
    assert.equal(palette.accent, "#0f766e");
  });
});

describe("Design Agent sanitization and retry", () => {
  afterEach(() => {
    setLlmClientForTests(null);
  });

  it("accepts Design Agent CSS that accidentally imports Google Fonts", async () => {
    installMocks({
      llm: {
        async completeJson(system: string, user: string) {
          if (system.includes("AgentTrust Design Agent")) {
            return validDesignPayload({
              stylesCss: `@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap");
body { margin: 0; font-family: Georgia, serif; color: #0f172a; }`,
              palette: {
                ink: "#0f172aff",
                accent: "#0f766e",
                background: "#f8fafc",
                card: "#ffffff",
                muted: "#475569",
              },
            });
          }
          return createDispatchingLlm(mockPlan).completeJson(system, user);
        },
      },
    });

    const taskId = "task_design-sanitize";
    seedTask(taskId);
    const deliverable = await runDesignAgent(taskId, "frontend_agent");
    const css = fs.readFileSync(`${taskOutputDir(taskId)}/styles.css`, "utf8");
    const tokens = JSON.parse(fs.readFileSync(`${taskOutputDir(taskId)}/design-tokens.json`, "utf8")) as {
      palette: { ink: string };
    };

    assert.equal(deliverable.type, "design");
    assert.doesNotMatch(css, /fonts\.googleapis\.com/);
    assert.doesNotMatch(css, /@import/);
    assert.equal(tokens.palette.ink, "#0f172a");
  });

  it("retries Design Agent once after LLM_INVALID_OUTPUT and succeeds", async () => {
    const users: string[] = [];
    let designCalls = 0;
    installMocks({
      llm: {
        async completeJson(system: string, user: string) {
          if (system.includes("AgentTrust Design Agent")) {
            designCalls += 1;
            users.push(user);
            if (designCalls === 1) {
              return validDesignPayload({
                palette: {
                  ink: "navy",
                  accent: "#0f766e",
                  background: "#f8fafc",
                  card: "#ffffff",
                  muted: "#475569",
                },
              });
            }
            return validDesignPayload();
          }
          return createDispatchingLlm(mockPlan).completeJson(system, user);
        },
      },
    });

    const taskId = "task_design-retry";
    seedTask(taskId);
    const deliverable = await runDesignAgent(taskId, "frontend_agent");

    assert.equal(designCalls, 2);
    assert.equal(deliverable.type, "design");
    assert.match(users[1], /palette\.ink must be a hex color/);
    assert.equal(fs.existsSync(`${taskOutputDir(taskId)}/styles.css`), true);
  });

  it("retries once on a transient JSON parse error", async () => {
    let calls = 0;
    setLlmClientForTests({
      async completeJson() {
        calls += 1;
        if (calls === 1) {
          throw new HttpError(502, "LLM_INVALID_JSON", "LLM response was not valid JSON");
        }
        return validDesignPayload();
      },
    });

    const parsed = await completeValidatedJson("system", "user prompt", parseDesignAgentOutput);
    assert.equal(calls, 2);
    assert.equal(parsed.brandName, "Harbor Roast");
  });

  it("does not retry LLM_NOT_CONFIGURED", async () => {
    let calls = 0;
    setLlmClientForTests({
      async completeJson() {
        calls += 1;
        throw new HttpError(503, "LLM_NOT_CONFIGURED", "GEMINI_API_KEY is not set in backend/.env");
      },
    });

    await assert.rejects(
      () => completeValidatedJson("system", "user prompt", parseDesignAgentOutput),
      (error: unknown) => error instanceof HttpError && error.code === "LLM_NOT_CONFIGURED"
    );
    assert.equal(calls, 1);
  });
});

describe("Frontend Agent HTML sanitization", () => {
  afterEach(() => {
    setLlmClientForTests(null);
  });

  it("strips Google Fonts link tags so a valid generated site still builds", async () => {
    installMocks({
      llm: {
        async completeJson(system: string, user: string) {
          const payload = siteLlmResponse(system, user, mockPlan) as {
            indexHtml?: string;
            appJs?: string;
          };
          if (system.includes("AgentTrust Frontend Agent") && payload.indexHtml) {
            return {
              ...payload,
              indexHtml: payload.indexHtml.replace(
                "<head>",
                `<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter&display=swap" rel="stylesheet">`
              ),
            };
          }
          return payload;
        },
      },
    });

    const taskId = "task_frontend-font-links";
    seedTask(taskId, {
      description: "Build a specialty coffee shop website with menu, cart, and order confirmation",
      acceptanceCriteria:
        "The menu lists each coffee item with its name and price. Cart updates quantity. Checkout shows an order confirmation.",
    });
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);

    const html = fs.readFileSync(`${taskOutputDir(taskId)}/index.html`, "utf8");
    assert.doesNotMatch(html, /fonts\.googleapis\.com/);
    assert.match(html, /href="\.\/styles\.css"/);
  });
});

describe("pipeline failure messages", () => {
  afterEach(() => {
    setLlmClientForTests(null);
  });

  it("records the exact Design Agent validation error when retries are exhausted", async () => {
    installMocks({
      llm: {
        async completeJson(system: string, user: string) {
          if (system.includes("AgentTrust Design Agent")) {
            return validDesignPayload({
              palette: {
                ink: "navy",
                accent: "#0f766e",
                background: "#f8fafc",
                card: "#ffffff",
                muted: "#475569",
              },
            });
          }
          return createDispatchingLlm(mockPlan).completeJson(system, user);
        },
      },
    });

    const taskId = "task_design-fail-message";
    seedTask(taskId, { status: TaskStatus.Funded });

    await assert.rejects(
      () => runAgentPipeline(taskId),
      (error: unknown) =>
        error instanceof HttpError &&
        error.code === "LLM_INVALID_OUTPUT" &&
        error.message === "palette.ink must be a hex color"
    );

    const messages = taskStore.getMessages(taskId);
    assert.ok(
      messages.some(
        (message) =>
          message.status === "failed" &&
          typeof message.summary === "string" &&
          message.summary.includes("palette.ink must be a hex color")
      )
    );
    assert.equal(taskStore.get(taskId)?.status, TaskStatus.Failed);
  });
});
