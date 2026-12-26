import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { after, before, describe, it } from "node:test";
import {
  clearDeveloperAgentsMemoryForTests,
  listDeveloperAgents,
  restoreDeveloperAgentsFromDatabase,
} from "../src/agents/registry";
import { DATA_ROOT } from "../src/config";
import { closeDatabaseForTests, sql } from "../src/db";
import { flushPersistence, loadDatabaseSnapshot } from "../src/persist";
import {
  installMocks,
  signedRegistrationBody,
  startOwnedWebhookServer,
  startTestServer,
  testDeveloper,
} from "./helpers";

const DEV_WALLET = testDeveloper.address;
const DEVELOPER_AGENTS_FILE = path.join(DATA_ROOT, "developer-agents.json");
let ownedWebhookUrl = "http://127.0.0.1:9/agent";
let ownedWebhook: Awaited<ReturnType<typeof startOwnedWebhookServer>> | undefined;

function registrationBody(overrides: Record<string, unknown> = {}) {
  return {
    name: "Persist Agent",
    description: "Survives process restarts when Postgres is configured.",
    category: "backend",
    capabilities: ["persistence"],
    priceUsdc: "750000",
    walletAddress: DEV_WALLET,
    endpointUrl: ownedWebhookUrl,
    ...overrides,
  };
}

describe("developer agent JSON fallback", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
    ownedWebhook = await startOwnedWebhookServer();
    ownedWebhookUrl = ownedWebhook.endpointUrl;
  });

  after(async () => {
    await server.close();
    await ownedWebhook?.close();
  });

  it("writes registered developer agents to developer-agents.json without DATABASE_URL", async () => {
    installMocks();
    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    assert.equal(created.status, 201);

    const stored = JSON.parse(fs.readFileSync(DEVELOPER_AGENTS_FILE, "utf8")) as Array<{
      profile: { id: string; name: string };
      endpointUrl: string;
    }>;
    assert.equal(stored.length, 1);
    assert.equal(stored[0].profile.id, created.body.agent.id);
    assert.equal(stored[0].profile.name, "Persist Agent");
    assert.equal(stored[0].endpointUrl, ownedWebhookUrl);
  });
});

describe("developer agent Postgres persistence", () => {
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
    ownedWebhookUrl = ownedWebhook.endpointUrl;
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

  it("persists registered developer agents and restores them after memory is cleared", async () => {
    installMocks();
    await flushPersistence();

    const created = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    assert.equal(created.status, 201);
    const agentId = created.body.agent.id as string;

    const rows = await sql<{ id: string; record: { profile: { id: string }; endpointUrl: string } }>(
      "select id, record from developer_agents"
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, agentId);
    assert.equal(rows[0].record.profile.id, agentId);
    assert.equal(rows[0].record.endpointUrl, ownedWebhookUrl);

    clearDeveloperAgentsMemoryForTests();
    assert.equal(listDeveloperAgents().length, 0);
    const missing = await server.request("/api/agents");
    assert.equal(missing.body.agents.length, 4);

    const snapshot = await loadDatabaseSnapshot();
    assert.ok(snapshot);
    restoreDeveloperAgentsFromDatabase(snapshot.developerAgents);
    await flushPersistence();

    const restored = listDeveloperAgents();
    assert.equal(restored.length, 1);
    assert.equal(restored[0].profile.id, agentId);
    assert.equal(restored[0].endpointUrl, ownedWebhookUrl);

    const listed = await server.request("/api/agents");
    assert.equal(listed.status, 200);
    assert.equal(listed.body.agents.length, 5);
    const registered = listed.body.agents.find((agent: { id: string }) => agent.id === agentId);
    assert.ok(registered);
    assert.equal(registered.name, "Persist Agent");
    assert.equal(registered.endpointUrl, undefined);
    assert.equal(registered.reputation, 70);
  });
});
