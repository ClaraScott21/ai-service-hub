import assert from "node:assert/strict";
import fs from "fs";
import http from "http";
import { AddressInfo } from "net";
import path from "path";
import { after, before, describe, it } from "node:test";
import { GENERATED_ROOT } from "../src/config";
import { setLlmClientForTests } from "../src/services/llm";
import {
  CLIENT,
  ESCROW,
  TX,
  installMocks,
  mockPlan,
  signedRegistrationBody,
  signedPlanBody, startTestServer,
  testDeveloper,
  waitForStatus,
} from "./helpers";
import { createDispatchingLlm } from "./mock-site-llm";

const DEV_WALLET = testDeveloper.address;

interface WebhookCapture {
  calls: unknown[];
}

async function startWebhookServer(
  handler: (body: any) => { status?: number; body?: unknown; raw?: string; delayMs?: number }
) {
  const capture: WebhookCapture = { calls: [] };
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
    capture.calls.push(parsed);
    const result = handler(parsed);
    if (result.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, result.delayMs));
    }
    res.writeHead(result.status ?? 200, { "content-type": "application/json" });
    res.end(result.raw ?? JSON.stringify(result.body ?? {}));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    capture,
    endpointUrl: `http://127.0.0.1:${port}/agent`,
    async close() {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    },
  };
}

function registrationBody(endpointUrl: string, overrides: Record<string, unknown> = {}) {
  return {
    name: "Copy Agent",
    description: "Writes extra product copy for the storefront.",
    category: "frontend",
    capabilities: ["copywriting", "product-blurbs"],
    priceUsdc: "500000",
    walletAddress: DEV_WALLET,
    endpointUrl,
    ...overrides,
  };
}

async function registerAgent(
  server: Awaited<ReturnType<typeof startTestServer>>,
  endpointUrl: string,
  overrides: Record<string, unknown> = {}
) {
  const result = await server.request("/api/agents", {
    method: "POST",
    body: JSON.stringify(await signedRegistrationBody(registrationBody(endpointUrl, overrides))),
  });
  return result;
}

describe("developer agent registration and webhooks", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
    setLlmClientForTests(null);
  });

  it("registers a developer agent and lists it with the four built-in agents", async () => {
    installMocks();
    const webhook = await startWebhookServer(() => ({
      body: { status: "completed", summary: "unused" },
    }));

    try {
      const created = await registerAgent(server, webhook.endpointUrl);
      assert.equal(created.status, 201);
      assert.match(created.body.agent.id, /^dev_copy_agent_[a-f0-9]{6}$/);
      assert.equal(created.body.agent.name, "Copy Agent");
      assert.equal(created.body.agent.category, "frontend");
      assert.equal(created.body.agent.priceUsdc, "500000");
      assert.equal(created.body.agent.reputation, 70);
      assert.equal(created.body.agent.status, "idle");
      assert.equal(created.body.agent.walletAddress, DEV_WALLET);
      assert.equal(created.body.agent.endpointUrl, webhook.endpointUrl);

      const listed = await server.request("/api/agents");
      assert.equal(listed.status, 200);
      assert.equal(listed.body.agents.length, 5);
      const ids = listed.body.agents.map((agent: { id: string }) => agent.id);
      assert.deepEqual(ids.slice(0, 4), [
        "frontend_agent",
        "design_agent",
        "backend_agent",
        "testing_agent",
      ]);
      const registered = listed.body.agents.find(
        (agent: { id: string }) => agent.id === created.body.agent.id
      );
      assert.ok(registered);
      assert.equal(registered.reputation, 70);
      assert.equal(registered.endpointUrl, undefined);
    } finally {
      await webhook.close();
    }
  });

  it("registers a developer agent with a non-website category", async () => {
    installMocks();
    const webhook = await startWebhookServer(() => ({
      body: { status: "completed", summary: "unused" },
    }));

    try {
      const created = await registerAgent(server, webhook.endpointUrl, {
        name: "Research Agent",
        description: "Produces sourced research briefs for the client.",
        category: "research",
        capabilities: ["research", "briefs"],
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.agent.category, "research");

      const listed = await server.request("/api/agents");
      const registered = listed.body.agents.find(
        (agent: { id: string }) => agent.id === created.body.agent.id
      );
      assert.ok(registered);
      assert.equal(registered.category, "research");
    } finally {
      await webhook.close();
    }
  });

  it("rejects invalid registration payloads", async () => {
    installMocks();

    const invalidWallet = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(registrationBody("http://127.0.0.1:9/agent", { walletAddress: "not-a-wallet" })),
    });
    assert.equal(invalidWallet.status, 400);
    assert.equal(invalidWallet.body.code, "INVALID_ADDRESS");

    const invalidPrice = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(registrationBody("http://127.0.0.1:9/agent", { priceUsdc: "0" })),
    });
    assert.equal(invalidPrice.status, 400);
    assert.equal(invalidPrice.body.code, "INVALID_USDC_AMOUNT");

    const metadata = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(
        registrationBody("http://169.254.169.254/latest/meta-data", { name: "Metadata Agent" })
      ),
    });
    assert.equal(metadata.status, 400);
    assert.equal(metadata.body.code, "INVALID_ENDPOINT_URL");

    const privateIp = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(registrationBody("http://10.0.0.1/agent", { name: "Private Agent" })),
    });
    assert.equal(privateIp.status, 400);
    assert.equal(privateIp.body.code, "INVALID_ENDPOINT_URL");

    const invalidCategory = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(
        registrationBody("http://127.0.0.1:9/agent", { category: "orchestrator", name: "Bad Category" })
      ),
    });
    assert.equal(invalidCategory.status, 400);
    assert.equal(invalidCategory.body.code, "INVALID_REQUEST");
    assert.match(
      invalidCategory.body.error,
      /category must be frontend, design, backend, testing, marketing, research, security, data, writing, or other/
    );
  });

  it("lets the Orchestrator select a registered developer agent", async () => {
    installMocks();
    const webhook = await startWebhookServer(() => ({
      body: { status: "completed", summary: "unused" },
    }));

    try {
      const created = await registerAgent(server, webhook.endpointUrl);
      assert.equal(created.status, 201);
      const developerId = created.body.agent.id as string;

      let capturedSystem = "";
      let capturedUser = "";
      const plan = {
        ...mockPlan,
        selectedAgents: [...mockPlan.selectedAgents, developerId],
        subtasks: [
          ...mockPlan.subtasks,
          { assignedAgent: developerId, description: "Write extra product copy" },
        ],
      };
      const dispatcher = createDispatchingLlm(plan);
      setLlmClientForTests({
        async completeJson(system: string, user: string) {
          capturedSystem = system;
          capturedUser = user;
          return dispatcher.completeJson(system, user);
        },
      });

      const planned = await server.request("/api/tasks/plan", {
        method: "POST",
        body: JSON.stringify(await signedPlanBody({
          clientWallet: CLIENT,
          description: "Build a shoe store",
          budgetUsdc: "10000000",
          acceptanceCriteria: "Working cart and checkout.",
        }))
      });

      assert.equal(planned.status, 201);
      assert.ok(planned.body.task.selectedAgents.includes(developerId));
      assert.equal(planned.body.task.quotedPriceUsdc, "6500000");
      assert.ok(
        planned.body.task.subtasks.some(
          (subtask: { assignedAgent: string }) => subtask.assignedAgent === developerId
        )
      );
      assert.match(capturedSystem, new RegExp(developerId));
      assert.match(capturedUser, new RegExp(developerId));
    } finally {
      await webhook.close();
      installMocks();
    }
  });

  it("calls the registered webhook, saves files, and keeps the shoe-store pipeline", async () => {
    installMocks();
    const webhook = await startWebhookServer((body) => ({
      body: {
        status: "completed",
        summary: "Copy Agent wrote extra product blurbs.",
        deliverable: {
          type: "other",
          location: `generated/${body.taskId}/copy/blurbs.txt`,
          summary: "Copy Agent wrote extra product blurbs.",
          verified: false,
        },
        files: [{ path: "copy/blurbs.txt", content: "Stride One: everyday trainer." }],
      },
    }));

    try {
      const created = await registerAgent(server, webhook.endpointUrl);
      const developerId = created.body.agent.id as string;
      setLlmClientForTests(
        createDispatchingLlm({
          ...mockPlan,
          selectedAgents: [...mockPlan.selectedAgents, developerId],
          subtasks: [
            ...mockPlan.subtasks,
            { assignedAgent: developerId, description: "Write extra product copy" },
          ],
        })
      );

      const planned = await server.request("/api/tasks/plan", {
        method: "POST",
        body: JSON.stringify(await signedPlanBody({
          clientWallet: CLIENT,
          description: "Build a shoe store",
          budgetUsdc: "10000000",
          acceptanceCriteria: "Working cart and checkout.",
        }))
      });
      assert.equal(planned.status, 201);
      const taskId = planned.body.task.id as string;

      const funded = await server.request(`/api/tasks/${taskId}/confirm-funded`, {
        method: "POST",
        body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
      });
      assert.equal(funded.status, 200);

      const submitted = await waitForStatus(server.request, taskId, "submitted");
      assert.equal(webhook.capture.calls.length, 1);
      const payload = webhook.capture.calls[0] as {
        taskId: string;
        fromAgent: string;
        toAgent: string;
        action: string;
        requirements?: { description?: string };
        budgetUsdc?: string;
      };
      assert.equal(payload.taskId, taskId);
      assert.equal(payload.fromAgent, "orchestrator");
      assert.equal(payload.toAgent, developerId);
      assert.equal(payload.action, "execute_task");
      assert.equal(payload.requirements?.description, "Write extra product copy");
      assert.equal(payload.budgetUsdc, "500000");

      const written = path.join(GENERATED_ROOT, taskId, "copy/blurbs.txt");
      assert.equal(fs.readFileSync(written, "utf8"), "Stride One: everyday trainer.");
      const developerSubtask = submitted.subtasks.find(
        (subtask: { assignedAgent: string }) => subtask.assignedAgent === developerId
      );
      assert.equal(developerSubtask.status, "completed");

      const live = await server.request(`/api/tasks/${taskId}`);
      assert.ok(
        live.body.messages.some(
          (message: { action: string; fromAgent: string; requirements?: { hiredBy?: string } }) =>
            message.action === "subcontract_task" &&
            message.fromAgent === "frontend_agent" &&
            message.requirements?.hiredBy === "frontend_agent"
        )
      );
    } finally {
      await webhook.close();
      installMocks();
    }
  });

  it("rejects path traversal in webhook files and fails the subtask honestly", async () => {
    installMocks();
    const webhook = await startWebhookServer(() => ({
      body: {
        status: "completed",
        summary: "Tried to write outside the task directory.",
        files: [{ path: "../escape.txt", content: "should not be written" }],
      },
    }));

    try {
      const created = await registerAgent(server, webhook.endpointUrl);
      const developerId = created.body.agent.id as string;
      setLlmClientForTests(
        createDispatchingLlm({
          ...mockPlan,
          selectedAgents: [...mockPlan.selectedAgents, developerId],
          subtasks: [
            ...mockPlan.subtasks,
            { assignedAgent: developerId, description: "Write extra product copy" },
          ],
        })
      );

      const planned = await server.request("/api/tasks/plan", {
        method: "POST",
        body: JSON.stringify(await signedPlanBody({
          clientWallet: CLIENT,
          description: "Build a shoe store",
          budgetUsdc: "10000000",
          acceptanceCriteria: "Working cart and checkout.",
        }))
      });
      const taskId = planned.body.task.id as string;
      await server.request(`/api/tasks/${taskId}/confirm-funded`, {
        method: "POST",
        body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
      });

      const failed = await waitForStatus(server.request, taskId, "failed");
      const developerSubtask = failed.subtasks.find(
        (subtask: { assignedAgent: string }) => subtask.assignedAgent === developerId
      );
      assert.equal(developerSubtask.status, "failed");
      assert.equal(fs.existsSync(path.join(GENERATED_ROOT, "escape.txt")), false);

      const live = await server.request(`/api/tasks/${taskId}`);
      const failure = live.body.messages.find(
        (message: { fromAgent: string; status?: string; summary?: string }) =>
          message.fromAgent === developerId && message.status === "failed"
      );
      assert.ok(failure);
      assert.match(failure.summary, /Path traversal|PATH_TRAVERSAL|not allowed/i);
    } finally {
      await webhook.close();
      installMocks();
    }
  });

  it("fails the subtask honestly when the webhook errors", async () => {
    installMocks();
    const webhook = await startWebhookServer(() => ({
      status: 500,
      body: { error: "copy service unavailable" },
    }));

    try {
      const created = await registerAgent(server, webhook.endpointUrl);
      const developerId = created.body.agent.id as string;
      setLlmClientForTests(
        createDispatchingLlm({
          ...mockPlan,
          selectedAgents: [...mockPlan.selectedAgents, developerId],
          subtasks: [
            ...mockPlan.subtasks,
            { assignedAgent: developerId, description: "Write extra product copy" },
          ],
        })
      );

      const planned = await server.request("/api/tasks/plan", {
        method: "POST",
        body: JSON.stringify(await signedPlanBody({
          clientWallet: CLIENT,
          description: "Build a shoe store",
          budgetUsdc: "10000000",
          acceptanceCriteria: "Working cart and checkout.",
        }))
      });
      const taskId = planned.body.task.id as string;
      await server.request(`/api/tasks/${taskId}/confirm-funded`, {
        method: "POST",
        body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
      });

      const failed = await waitForStatus(server.request, taskId, "failed");
      const developerSubtask = failed.subtasks.find(
        (subtask: { assignedAgent: string }) => subtask.assignedAgent === developerId
      );
      assert.equal(developerSubtask.status, "failed");
      assert.equal(webhook.capture.calls.length, 1);

      const live = await server.request(`/api/tasks/${taskId}`);
      const failure = live.body.messages.find(
        (message: { fromAgent: string; status?: string; summary?: string }) =>
          message.fromAgent === developerId && message.status === "failed"
      );
      assert.ok(failure);
      assert.match(failure.summary, /HTTP 500/);
      assert.doesNotMatch(failure.summary, /fake|simulated|placeholder/i);
    } finally {
      await webhook.close();
      installMocks();
    }
  });
});
