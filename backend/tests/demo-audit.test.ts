import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { getExternalAgentTimeoutMs } from "../src/config";
import { bufferedMaxFeePerGas } from "../src/services/chain";
import { CLIENT, installMocks, signedPlanBody, startTestServer } from "./helpers";

describe("demo reliability helpers", () => {
  it("defaults EXTERNAL_AGENT_TIMEOUT_MS to 120 seconds", () => {
    const previous = process.env.EXTERNAL_AGENT_TIMEOUT_MS;
    delete process.env.EXTERNAL_AGENT_TIMEOUT_MS;
    try {
      assert.equal(getExternalAgentTimeoutMs(), 120_000);
    } finally {
      if (previous === undefined) delete process.env.EXTERNAL_AGENT_TIMEOUT_MS;
      else process.env.EXTERNAL_AGENT_TIMEOUT_MS = previous;
    }
  });

  it("buffers submitWork maxFeePerGas to the larger of 2x base fee or 2x estimate", () => {
    assert.equal(bufferedMaxFeePerGas(100n, 150n), 300n);
    assert.equal(bufferedMaxFeePerGas(200n, 150n), 400n);
    assert.equal(bufferedMaxFeePerGas(0n, 0n), 0n);
  });
});

describe("JSON body parsing", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it("returns JSON INVALID_JSON for a malformed body", async () => {
    const response = await fetch(`${server.baseUrl}/api/tasks/plan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not-json",
    });
    const body = (await response.json()) as { code?: string };
    assert.equal(response.status, 400);
    assert.equal(body.code, "INVALID_JSON");
  });

  it("returns 400 instead of 500 when confirm-funded has no JSON body", async () => {
    const planned = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(
        await signedPlanBody({
          clientWallet: CLIENT,
          description: "Build a shoe store",
          budgetUsdc: "10000000",
          acceptanceCriteria: "Working cart and checkout.",
        })
      ),
    });
    assert.equal(planned.status, 201);
    const result = await server.request(`/api/tasks/${planned.body.task.id}/confirm-funded`, {
      method: "POST",
    });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_REQUEST");
  });
});
