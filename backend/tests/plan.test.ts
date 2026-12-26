import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { hashAcceptanceCriteria } from "../src/hash";
import { ORCHESTRATOR_SYSTEM_PROMPT } from "../src/orchestrator";
import { setLlmClientForTests } from "../src/services/llm";
import { CLIENT, installMocks, mockPlan, signedPlanBody, startTestServer } from "./helpers";

describe("POST /api/tasks/plan", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
    setLlmClientForTests(null);
  });

  it("rejects invalid plan payloads", async () => {
    const result = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify({ description: "missing fields" }),
    });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_REQUEST");
  });

  it("rejects an invalid client wallet", async () => {
    const result = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify({
        clientWallet: "not-a-wallet",
        description: "Build a shoe store",
        budgetUsdc: "10000000",
        acceptanceCriteria: "Working cart.",
      }),
    });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_ADDRESS");
  });

  it("creates a quoted plan with keccak256 acceptanceCriteriaHash", async () => {
    const result = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(await signedPlanBody({
        clientWallet: CLIENT,
        description: "Build me an online shoe store with product listings, a shopping cart, and checkout.",
        budgetUsdc: "10000000",
        acceptanceCriteria: "Working cart and checkout.",
      }))
    });

    assert.equal(result.status, 201);
    assert.equal(result.body.task.status, "awaiting_funding");
    assert.equal(result.body.task.quotedPriceUsdc, "6000000");
    assert.deepEqual(result.body.task.selectedAgents.sort(), [
      "backend_agent",
      "design_agent",
      "frontend_agent",
      "testing_agent",
    ]);
    assert.equal(
      result.body.task.acceptanceCriteriaHash,
      hashAcceptanceCriteria(result.body.task.acceptanceCriteria)
    );
    assert.match(result.body.task.acceptanceCriteriaHash, /^0x[a-f0-9]{64}$/);
    assert.ok(result.body.task.acceptanceCriteria.startsWith("Working cart and checkout."));
  });

  it("sends verifiable-criteria instructions and normalizes AI-added items", async () => {
    let capturedSystem = "";
    setLlmClientForTests({
      async completeJson(system: string) {
        capturedSystem = system;
        return {
          ...mockPlan,
          acceptanceCriteria: [
            "Working cart and checkout.",
            "The website looks good and is user-friendly.",
            "The layout is responsive and modern.",
            "Cart updates item quantity and subtotal immediately when adding/removing a product",
            "Submitting the checkout form displays an order confirmation summary",
            "The catalog page lists at least one product with a visible price",
            "Removing a cart item decreases the cart count by one",
            "The checkout form requires a shipping address before submit",
          ].join("\n"),
        };
      },
    });

    const clientCriteria = "Working cart and checkout.";
    const result = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(await signedPlanBody({
        clientWallet: CLIENT,
        description: "Build a shoe store",
        budgetUsdc: "10000000",
        acceptanceCriteria: clientCriteria,
      }))
    });

    installMocks();

    assert.equal(result.status, 201);
    assert.equal(capturedSystem, ORCHESTRATOR_SYSTEM_PROMPT);
    assert.match(capturedSystem, /objectively verifiable/);
    assert.match(capturedSystem, /looks good/);
    assert.ok(result.body.task.acceptanceCriteria.startsWith(clientCriteria));
    assert.match(
      result.body.task.acceptanceCriteria,
      /Cart updates item quantity and subtotal immediately when adding\/removing a product/
    );
    assert.doesNotMatch(
      result.body.task.acceptanceCriteria,
      /looks good|user-friendly|responsive and modern/i
    );
    assert.doesNotMatch(result.body.task.acceptanceCriteria, /shipping address/);
    assert.equal(
      result.body.task.acceptanceCriteriaHash,
      hashAcceptanceCriteria(result.body.task.acceptanceCriteria)
    );
  });

  it("rejects a quote above budget", async () => {
    const result = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(await signedPlanBody({
        clientWallet: CLIENT,
        description: "Build a shoe store",
        budgetUsdc: "1000000",
        acceptanceCriteria: "Working cart.",
      }))
    });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "BUDGET_TOO_LOW");
  });

  it("does not invent a plan when the LLM is not configured", async () => {
    setLlmClientForTests(null);
    const previousClaude = process.env.CLAUDE_API_KEY;
    const previousGrok = process.env.GROK_API_KEY;
    const previousGemini = process.env.GEMINI_API_KEY;
    const previousProvider = process.env.LLM_PROVIDER;
    delete process.env.CLAUDE_API_KEY;
    delete process.env.GROK_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.LLM_PROVIDER;

    const result = await server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(await signedPlanBody({
        clientWallet: CLIENT,
        description: "Build a shoe store",
        budgetUsdc: "10000000",
        acceptanceCriteria: "Working cart.",
      }))
    });

    if (previousClaude) process.env.CLAUDE_API_KEY = previousClaude;
    if (previousGrok) process.env.GROK_API_KEY = previousGrok;
    if (previousGemini) process.env.GEMINI_API_KEY = previousGemini;
    if (previousProvider) process.env.LLM_PROVIDER = previousProvider;
    installMocks();

    assert.equal(result.status, 503);
    assert.equal(result.body.code, "LLM_NOT_CONFIGURED");
  });
});
