import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { after, before, describe, it } from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import {
  AGENT_AUTH_MAX_AGE_MS,
  SubtaskStatus,
  TaskStatus,
  buildAgentAuthMessage,
  type AgentAuthAction,
} from "../../shared/types";
import { DATA_ROOT } from "../src/config";
import { closeDatabaseForTests, sql } from "../src/db";
import { flushPersistence } from "../src/persist";
import {
  CLIENT,
  ESCROW,
  TX,
  installMocks,
  seedTask,
  signAgentAuth,
  signedRegistrationBody,
  signedPlanBody,
  startOwnedWebhookServer,
  startTestServer,
} from "./helpers";
import { createDispatchingLlm } from "./mock-site-llm";
import { setLlmClientForTests } from "../src/services/llm";

const OWNER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as const;
const OTHER_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as const;
const owner = privateKeyToAccount(OWNER_KEY);
const other = privateKeyToAccount(OTHER_KEY);
const DEVELOPER_AGENTS_FILE = path.join(DATA_ROOT, "developer-agents.json");
let ENDPOINT = "http://127.0.0.1:9/agent";
let ownedWebhook: Awaited<ReturnType<typeof startOwnedWebhookServer>> | undefined;

function registrationBody(overrides: Record<string, unknown> = {}) {
  return {
    name: "Copy Agent",
    description: "Writes extra product copy for the storefront.",
    category: "frontend",
    capabilities: ["copywriting", "product-blurbs"],
    priceUsdc: "500000",
    walletAddress: owner.address,
    endpointUrl: ENDPOINT,
    ...overrides,
  };
}

async function signAuth(
  action: AgentAuthAction,
  agentId: string,
  timestamp = Date.now(),
  account = owner
) {
  const message = buildAgentAuthMessage(action, agentId, timestamp);
  const signature = await account.signMessage({ message });
  return { signature, timestamp };
}

function readStoredAgents() {
  if (!fs.existsSync(DEVELOPER_AGENTS_FILE)) return [];
  return JSON.parse(fs.readFileSync(DEVELOPER_AGENTS_FILE, "utf8")) as Array<{
    profile: { id: string; name: string; priceUsdc: string; walletAddress: string };
    endpointUrl: string;
  }>;
}

describe("developer portal agent jobs, edit, and delete", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
    ownedWebhook = await startOwnedWebhookServer();
    ENDPOINT = ownedWebhook.endpointUrl;
  });

  after(async () => {
    await server.close();
    await ownedWebhook?.close();
    setLlmClientForTests(null);
  });

  it("lists only funded jobs with onChainTaskId and this agent's price", async () => {
    installMocks();
    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    assert.equal(created.status, 201);
    const developerId = created.body.agent.id as string;

    setLlmClientForTests(
      createDispatchingLlm({
        summary: "Build a shoe store",
        selectedAgents: ["frontend_agent", "design_agent", "backend_agent", "testing_agent", developerId],
        subtasks: [
          { assignedAgent: "backend_agent", description: "Write catalog and cart logic" },
          { assignedAgent: "frontend_agent", description: "Build listings, cart, and checkout" },
          { assignedAgent: "design_agent", description: "Create logo and brand assets" },
          { assignedAgent: "testing_agent", description: "Verify files and checkout" },
          { assignedAgent: developerId, description: "Write extra product copy" },
        ],
        acceptanceCriteria:
          "The storefront lists each product with its name and price, and checkout shows an order confirmation summary.",
      })
    );

    const planned = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(await signedPlanBody({
        clientWallet: CLIENT,
        description: "Build a shoe store",
        budgetUsdc: "10000000",
        acceptanceCriteria: "Working cart and checkout.",
      })),
    });
    assert.equal(planned.status, 201);
    const fundedTaskId = planned.body.task.id as string;
    assert.equal(planned.body.task.status, "awaiting_funding");

    const unsignedJobs = await server.request(`/api/agents/${developerId}/jobs`);
    assert.equal(unsignedJobs.status, 401);

    const viewAuth = await signAgentAuth("view", developerId);
    const jobHeaders = {
      "x-agent-signature": viewAuth.signature,
      "x-agent-timestamp": String(viewAuth.timestamp),
    };
    const beforeFund = await server.request(`/api/agents/${developerId}/jobs`, { headers: jobHeaders });
    assert.equal(beforeFund.status, 200);
    assert.deepEqual(beforeFund.body.jobs, []);

    const funded = await server.request(`/api/tasks/${fundedTaskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "7" }),
    });
    assert.equal(funded.status, 200);

    seedTask("task_unfunded_copy", {
      status: TaskStatus.AwaitingFunding,
      selectedAgents: [developerId],
      subtasks: [
        {
          id: "sub_unfunded",
          taskId: "task_unfunded_copy",
          assignedAgent: developerId,
          description: "Unfunded copy work",
          priceUsdc: "500000",
          status: SubtaskStatus.Pending,
        },
      ],
    });

    const jobs = await server.request(`/api/agents/${developerId}/jobs`, { headers: jobHeaders });
    assert.equal(jobs.status, 200);
    assert.equal(jobs.body.jobs.length, 1);
    assert.equal(jobs.body.jobs[0].taskId, fundedTaskId);
    assert.equal(jobs.body.jobs[0].onChainTaskId, "7");
    assert.equal(jobs.body.jobs[0].priceUsdc, "500000");
    assert.ok(jobs.body.jobs[0].status);
    assert.ok(jobs.body.jobs[0].createdAt);

    const builtinJobs = await server.request("/api/agents/frontend_agent/jobs");
    assert.equal(builtinJobs.status, 401);

    const listed = await server.request("/api/agents");
    const registered = listed.body.agents.find((agent: { id: string }) => agent.id === developerId);
    assert.equal(registered.endpointUrl, undefined);

    const privateAgent = await server.request(`/api/agents/${developerId}`, { headers: jobHeaders });
    assert.equal(privateAgent.status, 200);
    assert.equal(privateAgent.body.agent.endpointUrl, ENDPOINT);

    const missing = await server.request("/api/agents/dev_missing_agent/jobs");
    assert.equal(missing.status, 404);
    assert.equal(missing.body.code, "AGENT_NOT_FOUND");
  });

  it("updates a developer agent when the owner signs a fresh message", async () => {
    installMocks();
    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    const agentId = created.body.agent.id as string;
    const auth = await signAuth("update", agentId);

    const patched = await server.request(`/api/agents/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: "Copy Agent Plus",
        priceUsdc: "750000",
        category: "writing",
        ...auth,
      }),
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.agent.name, "Copy Agent Plus");
    assert.equal(patched.body.agent.priceUsdc, "750000");
    assert.equal(patched.body.agent.category, "writing");
    assert.equal(patched.body.agent.walletAddress, owner.address);

    const stored = readStoredAgents().find((agent) => agent.profile.id === agentId);
    assert.ok(stored);
    assert.equal(stored.profile.name, "Copy Agent Plus");
    assert.equal(stored.profile.priceUsdc, "750000");
  });

  it("rejects PATCH from the wrong wallet, expired signatures, and invalid signatures", async () => {
    installMocks();
    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    const agentId = created.body.agent.id as string;

    const wrong = await signAuth("update", agentId, Date.now(), other);
    const wrongWallet = await server.request(`/api/agents/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify({ name: "Hijacked Agent", ...wrong }),
    });
    assert.equal(wrongWallet.status, 403);
    assert.equal(wrongWallet.body.code, "SIGNATURE_WALLET_MISMATCH");

    const expired = await signAuth("update", agentId, Date.now() - AGENT_AUTH_MAX_AGE_MS - 1_000);
    const expiredPatch = await server.request(`/api/agents/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify({ name: "Expired Agent", ...expired }),
    });
    assert.equal(expiredPatch.status, 401);
    assert.equal(expiredPatch.body.code, "SIGNATURE_EXPIRED");

    const invalid = await server.request(`/api/agents/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: "Bad Sig Agent",
        signature: `0x${"ab".repeat(65)}`,
        timestamp: Date.now(),
      }),
    });
    assert.equal(invalid.status, 401);
    assert.equal(invalid.body.code, "INVALID_SIGNATURE");

    const listed = await server.request("/api/agents");
    const current = listed.body.agents.find((agent: { id: string }) => agent.id === agentId);
    assert.equal(current.name, "Copy Agent");
  });

  it("rejects PATCH of built-in agents, unknown ids, invalid fields, and unsafe URLs", async () => {
    installMocks();
    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    const agentId = created.body.agent.id as string;

    const builtinAuth = await signAuth("update", "frontend_agent");
    const builtin = await server.request("/api/agents/frontend_agent", {
      method: "PATCH",
      body: JSON.stringify({ name: "Nope", ...builtinAuth }),
    });
    assert.equal(builtin.status, 403);
    assert.equal(builtin.body.code, "BUILTIN_AGENT_IMMUTABLE");

    const unknownAuth = await signAuth("update", "dev_does_not_exist");
    const unknown = await server.request("/api/agents/dev_does_not_exist", {
      method: "PATCH",
      body: JSON.stringify({ name: "Nope", ...unknownAuth }),
    });
    assert.equal(unknown.status, 404);

    const auth = await signAuth("update", agentId);
    const invalidPrice = await server.request(`/api/agents/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify({ priceUsdc: "0", ...auth }),
    });
    assert.equal(invalidPrice.status, 400);
    assert.equal(invalidPrice.body.code, "INVALID_USDC_AMOUNT");

    const unsafe = await server.request(`/api/agents/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify({
        endpointUrl: "http://169.254.169.254/latest/meta-data",
        ...(await signAuth("update", agentId)),
      }),
    });
    assert.equal(unsafe.status, 400);
    assert.equal(unsafe.body.code, "INVALID_ENDPOINT_URL");
  });

  it("deletes a developer agent with a valid owner signature, including header auth", async () => {
    installMocks();
    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody({ name: "Delete Me Agent" }))),
    });
    const agentId = created.body.agent.id as string;
    const auth = await signAuth("delete", agentId);

    const deleted = await server.request(`/api/agents/${agentId}`, {
      method: "DELETE",
      headers: {
        "x-agent-signature": auth.signature,
        "x-agent-timestamp": String(auth.timestamp),
      },
      body: JSON.stringify({}),
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.deleted, true);
    assert.equal(deleted.body.id, agentId);

    const listed = await server.request("/api/agents");
    assert.equal(
      listed.body.agents.some((agent: { id: string }) => agent.id === agentId),
      false
    );
    assert.equal(
      readStoredAgents().some((agent) => agent.profile.id === agentId),
      false
    );
  });

  it("rejects DELETE with the wrong signer or invalid signature, built-in agents, and unknown ids", async () => {
    installMocks();
    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody({ name: "Keep Me Agent" }))),
    });
    const agentId = created.body.agent.id as string;

    const wrong = await signAuth("delete", agentId, Date.now(), other);
    const wrongWallet = await server.request(`/api/agents/${agentId}`, {
      method: "DELETE",
      body: JSON.stringify(wrong),
    });
    assert.equal(wrongWallet.status, 403);
    assert.equal(wrongWallet.body.code, "SIGNATURE_WALLET_MISMATCH");

    const invalid = await server.request(`/api/agents/${agentId}`, {
      method: "DELETE",
      body: JSON.stringify({
        signature: `0x${"cd".repeat(65)}`,
        timestamp: Date.now(),
      }),
    });
    assert.equal(invalid.status, 401);
    assert.equal(invalid.body.code, "INVALID_SIGNATURE");

    const builtin = await server.request("/api/agents/testing_agent", {
      method: "DELETE",
      body: JSON.stringify(await signAuth("delete", "testing_agent")),
    });
    assert.equal(builtin.status, 403);
    assert.equal(builtin.body.code, "BUILTIN_AGENT_IMMUTABLE");

    const unknown = await server.request("/api/agents/dev_missing_delete", {
      method: "DELETE",
      body: JSON.stringify(await signAuth("delete", "dev_missing_delete")),
    });
    assert.equal(unknown.status, 404);

    const listed = await server.request("/api/agents");
    assert.ok(listed.body.agents.some((agent: { id: string }) => agent.id === agentId));
  });
});

describe("developer portal Postgres persistence for edit and delete", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  const previousPglite = process.env.AGENTTRUST_PGLITE;
  const previousDatabaseUrl = process.env.DATABASE_URL;

  before(async () => {
    delete process.env.DATABASE_URL;
    process.env.AGENTTRUST_PGLITE = "1";
    installMocks();
    await flushPersistence();
    server = await startTestServer();
    ownedWebhook = await startOwnedWebhookServer();
    ENDPOINT = ownedWebhook.endpointUrl;
  });

  after(async () => {
    await server.close();
    await ownedWebhook?.close();
    await closeDatabaseForTests();
    if (previousPglite === undefined) delete process.env.AGENTTRUST_PGLITE;
    else process.env.AGENTTRUST_PGLITE = previousPglite;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
  });

  it("persists PATCH updates and DELETE removals in Postgres", async () => {
    installMocks();
    await flushPersistence();

    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody({ name: "Portal Persist Agent" }))),
    });
    assert.equal(created.status, 201);
    const agentId = created.body.agent.id as string;

    const patched = await server.request(`/api/agents/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify({
        description: "Updated description that should persist in Postgres.",
        ...(await signAuth("update", agentId)),
      }),
    });
    assert.equal(patched.status, 200);

    const afterPatch = await sql<{ id: string; record: { profile: { description: string } } }>(
      "select id, record from developer_agents where id = $1",
      [agentId]
    );
    assert.equal(afterPatch.length, 1);
    assert.equal(
      afterPatch[0].record.profile.description,
      "Updated description that should persist in Postgres."
    );

    const deleted = await server.request(`/api/agents/${agentId}`, {
      method: "DELETE",
      body: JSON.stringify(await signAuth("delete", agentId)),
    });
    assert.equal(deleted.status, 200);

    const afterDelete = await sql<{ id: string }>("select id from developer_agents where id = $1", [
      agentId,
    ]);
    assert.equal(afterDelete.length, 0);
    assert.equal(
      readStoredAgents().some((agent) => agent.profile.id === agentId),
      false
    );
  });
});
