import assert from "node:assert/strict";
import fs from "fs";
import http from "http";
import { AddressInfo } from "net";
import path from "path";
import { after, before, describe, it } from "node:test";
import { TaskStatus } from "../../shared/types";
import { issueTaskAccessToken } from "../src/taskAccess";
import { verifyDeveloperDeliverablesOnDisk } from "../src/agents/testing";
import { GENERATED_ROOT, getPublicBaseUrl } from "../src/config";
import { getOrchestratorSystemPrompt } from "../src/orchestrator";
import { writeTaskFile } from "../src/paths";
import { setLlmClientForTests } from "../src/services/llm";
import {
  CLIENT,
  ESCROW,
  TX,
  installMocks,
  seedTask,
  signedRegistrationBody,
  signedPlanBody, startTestServer,
  testDeveloper,
  waitForStatus,
} from "./helpers";
import { createDispatchingLlm } from "./mock-site-llm";

const DEV_WALLET = testDeveloper.address;
const SEO_MARKDOWN = `# Hero headline
Feature copy for the product launch.
`;
const SEO_JSON = JSON.stringify(
  {
    title: "SEO metadata for the launch page",
    description: "Hero headline and feature copy for search snippets.",
    keywords: ["seo", "metadata", "headline"],
  },
  null,
  2
);

async function startWebhookServer(
  handler: (body: any) => { status?: number; body?: unknown }
) {
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    const text = Buffer.concat(chunks).toString("utf8");
    const parsed = text ? JSON.parse(text) : null;
    if (parsed?.action === "verify_webhook") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ challenge: parsed.challenge }));
      return;
    }
    const result = handler(parsed);
    res.writeHead(result.status ?? 200, { "content-type": "application/json" });
    res.end(JSON.stringify(result.body ?? {}));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    endpointUrl: `http://127.0.0.1:${port}/agent`,
    async close() {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    },
  };
}

function seoPlan(developerId: string, includeTestingAgent = true) {
  return {
    summary: "Hire the SEO copy agent",
    selectedAgents: includeTestingAgent ? [developerId, "testing_agent"] : [developerId],
    subtasks: includeTestingAgent
      ? [
          { assignedAgent: developerId, description: "Write SEO metadata, hero headlines, and feature copy" },
          { assignedAgent: "testing_agent", description: "Verify the delivered copy files" },
        ]
      : [{ assignedAgent: developerId, description: "Write SEO metadata, hero headlines, and feature copy" }],
    acceptanceCriteria: "",
  };
}

async function registerSeoAgent(
  server: Awaited<ReturnType<typeof startTestServer>>,
  endpointUrl: string
) {
  const created = await server.request("/api/agents", {
    method: "POST",
    body: JSON.stringify(
      await signedRegistrationBody({
        name: "SEO & Copy Agent",
        description: "Generates SEO metadata, hero headlines, and feature copy.",
        category: "marketing",
        capabilities: ["seo", "copywriting", "metadata"],
        priceUsdc: "500000",
        walletAddress: DEV_WALLET,
        endpointUrl,
      })
    ),
  });
  assert.equal(created.status, 201);
  return created.body.agent.id as string;
}

async function planAndFundSeoTask(
  server: Awaited<ReturnType<typeof startTestServer>>,
  developerId: string
) {
  setLlmClientForTests(createDispatchingLlm(seoPlan(developerId)));
  const planned = await server.request("/api/tasks/plan", {
    method: "POST",
    body: JSON.stringify(await signedPlanBody({
      clientWallet: CLIENT,
      description: "Generates SEO metadata, hero headlines, feature copy",
      budgetUsdc: "10000000",
      acceptanceCriteria:
        "The delivered files include SEO metadata, a hero headline, and feature copy.",
    }))
  });
  assert.equal(planned.status, 201);
  assert.deepEqual(planned.body.task.selectedAgents, [developerId]);
  assert.equal(planned.body.task.quotedPriceUsdc, "500000");
  assert.equal(
    planned.body.task.subtasks.some(
      (subtask: { assignedAgent: string }) => subtask.assignedAgent === "testing_agent"
    ),
    false
  );
  const taskId = planned.body.task.id as string;
  const funded = await server.request(`/api/tasks/${taskId}/confirm-funded`, {
    method: "POST",
    body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
  });
  assert.equal(funded.status, 200);
  return { taskId, token: planned.headers.get("x-task-access-token") || "" };
}

describe("non-website developer-agent tasks", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
    setLlmClientForTests(null);
  });

  it("tells the Orchestrator to hire only matching developer agents for non-website work", async () => {
    installMocks();
    const webhook = await startWebhookServer(() => ({
      body: { status: "completed", summary: "unused" },
    }));
    try {
      const developerId = await registerSeoAgent(server, webhook.endpointUrl);
      const prompt = getOrchestratorSystemPrompt();
      assert.match(prompt, new RegExp(developerId));
      assert.match(prompt, /non-website task that matches a registered developer agent/);
      assert.match(prompt, /assign only the matching developer agent\(s\)/);
      assert.match(prompt, /testing_agent is only for website tasks/);
      assert.match(prompt, /Do not assign testing_agent to non-website tasks/);
      assert.match(prompt, /Do not add testing_agent, frontend_agent, design_agent, or backend_agent/);
      assert.doesNotMatch(prompt, /assign only the matching developer agent\(s\) and testing_agent/);
    } finally {
      await webhook.close();
      installMocks();
    }
  });

  it("quotes only the developer agent price and strips a mistaken testing_agent", async () => {
    installMocks();
    const webhook = await startWebhookServer(() => ({
      body: { status: "completed", summary: "unused" },
    }));
    try {
      const developerId = await registerSeoAgent(server, webhook.endpointUrl);
      for (const includeTestingAgent of [false, true]) {
        setLlmClientForTests(createDispatchingLlm(seoPlan(developerId, includeTestingAgent)));
        const planned = await server.request("/api/tasks/plan", {
          method: "POST",
          body: JSON.stringify(await signedPlanBody({
            clientWallet: CLIENT,
            description: "Generates SEO metadata, hero headlines, feature copy",
            budgetUsdc: "10000000",
            acceptanceCriteria:
              "The delivered files include SEO metadata, a hero headline, and feature copy.",
          }))
        });
        assert.equal(planned.status, 201);
        assert.deepEqual(planned.body.task.selectedAgents, [developerId]);
        assert.equal(planned.body.task.quotedPriceUsdc, "500000");
        assert.equal(planned.body.task.selectedAgents.includes("testing_agent"), false);
      }
    } finally {
      await webhook.close();
      installMocks();
    }
  });

  it("still includes testing_agent when planning a website task", async () => {
    installMocks();
    const planned = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(await signedPlanBody({
        clientWallet: CLIENT,
        description: "Build me an online shoe store with product listings, a shopping cart, and checkout.",
        budgetUsdc: "10000000",
        acceptanceCriteria: "Working cart and checkout.",
      }))
    });
    assert.equal(planned.status, 201);
    assert.equal(planned.body.task.selectedAgents.includes("testing_agent"), true);
    assert.deepEqual(planned.body.task.selectedAgents.sort(), [
      "backend_agent",
      "design_agent",
      "frontend_agent",
      "testing_agent",
    ]);
  });

  it("validates developer-agent files and reaches submitted for markdown and JSON deliverables", async () => {
    installMocks();
    const webhook = await startWebhookServer((body) => ({
      body: {
        status: "completed",
        summary: "SEO & Copy Agent wrote marketing copy and metadata.",
        deliverable: {
          type: "other",
          location: `generated/${body.taskId}/marketing-copy.md`,
          summary: "SEO & Copy Agent wrote marketing copy and metadata.",
          verified: false,
        },
        files: [
          { path: "marketing-copy.md", content: SEO_MARKDOWN },
          { path: "seo-copy.json", content: SEO_JSON },
        ],
      },
    }));

    try {
      const developerId = await registerSeoAgent(server, webhook.endpointUrl);
      const { taskId, token } = await planAndFundSeoTask(server, developerId);
      const submitted = await waitForStatus(server.request, taskId, "submitted");
      const previewUrl = `${getPublicBaseUrl()}/preview/${taskId}/`;

      assert.equal(submitted.status, "submitted");
      assert.equal(submitted.selectedAgents.includes("testing_agent"), false);
      assert.equal(
        submitted.selectedAgents.includes("frontend_agent") ||
          submitted.selectedAgents.includes("design_agent") ||
          submitted.selectedAgents.includes("backend_agent"),
        false
      );
      assert.ok(submitted.deliverables.length > 0);
      assert.equal(
        submitted.deliverables.every(
          (item: { verified: boolean; previewUrl?: string }) =>
            item.verified === true && item.previewUrl === previewUrl
        ),
        true
      );
      const previewable = submitted.deliverables.find(
        (item: { type: string; verified: boolean; previewUrl?: string }) =>
          item.verified && item.previewUrl
      );
      assert.ok(previewable);
      assert.equal(previewable.previewUrl, previewUrl);
      assert.equal(fs.existsSync(path.join(GENERATED_ROOT, taskId, "index.html")), false);
      assert.equal(
        fs.readFileSync(path.join(GENERATED_ROOT, taskId, "marketing-copy.md"), "utf8"),
        SEO_MARKDOWN
      );

      assert.equal(fs.existsSync(path.join(GENERATED_ROOT, taskId, "test-report.json")), false);

      const preview = await fetch(`${server.baseUrl}/preview/${taskId}/${token}/`);
      const html = await preview.text();
      assert.equal(preview.status, 200);
      assert.match(preview.headers.get("content-type") || "", /text\/html/);
      assert.match(html, /marketing-copy\.md/);
      assert.match(html, /seo-copy\.json/);
      assert.match(html, /Hero headline/);
      assert.match(html, /SEO metadata for the launch page/);
    } finally {
      await webhook.close();
      installMocks();
    }
  });

  it("fails the task when developer-agent output is empty or invalid JSON", async () => {
    installMocks();
    const emptyWebhook = await startWebhookServer((body) => ({
      body: {
        status: "completed",
        summary: "Wrote empty files.",
        files: [
          { path: "marketing-copy.md", content: "   " },
          { path: "seo-copy.json", content: "" },
        ],
        deliverable: {
          type: "other",
          location: `generated/${body.taskId}/marketing-copy.md`,
          summary: "Wrote empty files.",
          verified: false,
        },
      },
    }));

    try {
      const developerId = await registerSeoAgent(server, emptyWebhook.endpointUrl);
      const { taskId } = await planAndFundSeoTask(server, developerId);
      const failed = await waitForStatus(server.request, taskId, "failed");
      assert.equal(failed.status, "failed");
      assert.equal(failed.selectedAgents.includes("testing_agent"), false);
      assert.equal(
        failed.subtasks.some(
          (subtask: { assignedAgent: string }) => subtask.assignedAgent === "testing_agent"
        ),
        false
      );
      const live = await server.request(`/api/tasks/${taskId}`);
      const failure = live.body.messages.find(
        (message: { action: string; status?: string; summary?: string }) =>
          message.action === "pipeline_failed" && message.status === "failed"
      );
      assert.ok(failure);
      assert.match(failure.summary, /non-empty|missing or empty/i);
    } finally {
      await emptyWebhook.close();
      installMocks();
    }

    const invalidWebhook = await startWebhookServer((body) => ({
      body: {
        status: "completed",
        summary: "Wrote broken JSON.",
        files: [
          { path: "marketing-copy.md", content: SEO_MARKDOWN },
          { path: "seo-copy.json", content: "{not-json" },
        ],
        deliverable: {
          type: "other",
          location: `generated/${body.taskId}/seo-copy.json`,
          summary: "Wrote broken JSON.",
          verified: false,
        },
      },
    }));

    try {
      const developerId = await registerSeoAgent(server, invalidWebhook.endpointUrl);
      const { taskId } = await planAndFundSeoTask(server, developerId);
      const failed = await waitForStatus(server.request, taskId, "failed");
      assert.equal(failed.status, "failed");
      const live = await server.request(`/api/tasks/${taskId}`);
      const failure = live.body.messages.find(
        (message: { action: string; status?: string; summary?: string }) =>
          message.action === "pipeline_failed" && message.status === "failed"
      );
      assert.ok(failure);
      assert.match(failure.summary, /seo-copy\.json is not valid JSON/);
    } finally {
      await invalidWebhook.close();
      installMocks();
    }
  });

  it("renders a safe HTML preview when index.html is missing", async () => {
    installMocks();
    const taskId = "task_preview-copy";
    seedTask(taskId, {
      description: "Generates SEO metadata, hero headlines, feature copy",
      status: TaskStatus.Submitted,
      selectedAgents: ["dev_seo_copy_agent_preview"],
      acceptanceCriteria: "The delivered files include SEO metadata and a hero headline.",
    });
    writeTaskFile(taskId, "marketing-copy.md", `${SEO_MARKDOWN}<script>alert("xss")</script>\n`);
    writeTaskFile(taskId, "seo-copy.json", SEO_JSON);
    const token = issueTaskAccessToken(taskId);

    const preview = await fetch(`${server.baseUrl}/preview/${taskId}/${token}/`);
    const html = await preview.text();
    assert.equal(preview.status, 200);
    assert.match(preview.headers.get("content-type") || "", /text\/html/);
    assert.match(html, /Delivered files/);
    assert.match(html, /marketing-copy\.md/);
    assert.match(html, /Hero headline/);
    assert.match(html, /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt;/);
    assert.equal(html.includes('<script>alert("xss")</script>'), false);

    const markdown = await fetch(`${server.baseUrl}/preview/${taskId}/${token}/marketing-copy.md`);
    assert.equal(markdown.status, 200);
    assert.match(markdown.headers.get("content-type") || "", /text\/plain/);
    assert.match(await markdown.text(), /Hero headline/);
  });

  it("uses a deterministic fallback when the LLM is not configured", async () => {
    installMocks();
    setLlmClientForTests(null);
    const previous = {
      LLM_PROVIDER: process.env.LLM_PROVIDER,
      CLAUDE_API_KEY: process.env.CLAUDE_API_KEY,
      GROK_API_KEY: process.env.GROK_API_KEY,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    };
    delete process.env.LLM_PROVIDER;
    delete process.env.CLAUDE_API_KEY;
    delete process.env.GROK_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const taskId = "task_copy-fallback";
      seedTask(taskId, {
        description: "Generates SEO metadata, hero headlines, feature copy",
        selectedAgents: ["dev_seo_copy_agent_fallback"],
        acceptanceCriteria:
          "The delivered files include SEO metadata, a hero headline, and feature copy.",
      });
      writeTaskFile(taskId, "marketing-copy.md", SEO_MARKDOWN);
      writeTaskFile(taskId, "seo-copy.json", SEO_JSON);

      const report = await verifyDeveloperDeliverablesOnDisk(taskId);
      assert.equal(report.passed, true);
      assert.equal(report.criteria.every((item) => item.ok), true);
      assert.ok(report.criteria[0]?.detail.includes("matched terms") || report.criteria[0]?.ok);
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      installMocks();
    }
  });
});
