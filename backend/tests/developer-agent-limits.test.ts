import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { resetAgentRegisterRateLimitForTests } from "../src/middleware/agentRegisterRateLimit";
import {
  installMocks,
  signedRegistrationBody,
  startOwnedWebhookServer,
  startTestServer,
  testDeveloper,
} from "./helpers";

const DEV_WALLET = testDeveloper.address;
let webhook: Awaited<ReturnType<typeof startOwnedWebhookServer>>;

function registrationBody(overrides: Record<string, unknown> = {}) {
  return {
    name: "Copy Agent",
    description: "Writes extra product copy for the storefront.",
    category: "frontend",
    capabilities: ["copywriting"],
    priceUsdc: "500000",
    walletAddress: DEV_WALLET,
    endpointUrl: webhook.endpointUrl,
    ...overrides,
  };
}

describe("developer agent registration limits", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
    webhook = await startOwnedWebhookServer();
  });

  after(async () => {
    await server.close();
    await webhook.close();
  });

  it("rate-limits POST /api/agents with 429 RATE_LIMITED", async () => {
    const previousMax = process.env.AGENT_REGISTER_RATE_LIMIT_MAX;
    const previousWindow = process.env.AGENT_REGISTER_RATE_LIMIT_WINDOW_MS;
    process.env.AGENT_REGISTER_RATE_LIMIT_MAX = "2";
    process.env.AGENT_REGISTER_RATE_LIMIT_WINDOW_MS = "60000";
    installMocks();
    resetAgentRegisterRateLimitForTests();

    const first = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    const second = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody({ name: "Copy Agent Two" }))),
    });
    const third = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody({ name: "Copy Agent Three" }))),
    });

    if (previousMax === undefined) delete process.env.AGENT_REGISTER_RATE_LIMIT_MAX;
    else process.env.AGENT_REGISTER_RATE_LIMIT_MAX = previousMax;
    if (previousWindow === undefined) delete process.env.AGENT_REGISTER_RATE_LIMIT_WINDOW_MS;
    else process.env.AGENT_REGISTER_RATE_LIMIT_WINDOW_MS = previousWindow;
    resetAgentRegisterRateLimitForTests();

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(third.status, 429);
    assert.equal(third.body.code, "RATE_LIMITED");
    assert.ok(third.headers.get("retry-after"));
  });

  it("rejects registration when MAX_DEVELOPER_AGENTS is reached", async () => {
    const previousMax = process.env.MAX_DEVELOPER_AGENTS;
    process.env.MAX_DEVELOPER_AGENTS = "1";
    installMocks();

    const first = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody())),
    });
    const second = await server.request("/api/agents", {
      method: "POST",
      body: JSON.stringify(await signedRegistrationBody(registrationBody({ name: "Second Agent" }))),
    });

    if (previousMax === undefined) delete process.env.MAX_DEVELOPER_AGENTS;
    else process.env.MAX_DEVELOPER_AGENTS = previousMax;

    assert.equal(first.status, 201);
    assert.equal(second.status, 409);
    assert.equal(second.body.code, "AGENT_LIMIT_REACHED");

    const listed = await server.request("/api/agents");
    assert.equal(listed.body.agents.length, 5);
  });
});
