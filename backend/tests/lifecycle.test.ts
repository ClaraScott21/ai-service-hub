import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { CLIENT, ESCROW, TX, installMocks, signedPlanBody, startTestServer, waitForStatus } from "./helpers";

describe("task lifecycle endpoints", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it("lists agents with live reputation", async () => {
    const result = await server.request("/api/agents");
    assert.equal(result.status, 200);
    assert.equal(result.body.agents.length, 4);
    assert.equal(typeof result.body.agents[0].reputation, "number");
  });

  it("returns 404 for an unknown task", async () => {
    const result = await server.request("/api/tasks/task_missing-id");
    assert.equal(result.status, 404);
  });

  it("plans, verifies funding, runs agents, then approve/dispute/ruling", async () => {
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
    const taskId = planned.body.task.id as string;

    const funded = await server.request(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({
        txHash: TX,
        escrowAddress: ESCROW,
        onChainTaskId: "1",
      }),
    });
    assert.equal(funded.status, 200);
    assert.equal(funded.body.task.status, "funded");

    const submitted = await waitForStatus(server.request, taskId, "submitted");
    assert.equal(submitted.deliverables.every((item: { verified: boolean }) => item.verified), true);

    const live = await server.request(`/api/tasks/${taskId}`);
    assert.ok(Array.isArray(live.body.messages));
    assert.ok(
      live.body.messages.some(
        (message: { action: string; fromAgent: string; requirements?: { hiredBy?: string } }) =>
          message.action === "subcontract_task" &&
          message.fromAgent === "frontend_agent" &&
          message.requirements?.hiredBy === "frontend_agent"
      )
    );

    const previewToken = planned.headers.get("x-task-access-token");
    const preview = await fetch(`${server.baseUrl}/preview/${taskId}/${previewToken}/`);
    assert.equal(preview.status, 200);

    const approved = await server.request(`/api/tasks/${taskId}/approve`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX }),
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.task.status, "released");
  });

  it("records a verified dispute and chain ruling", async () => {
    installMocks({
      chain: {
        async readRuling() {
          return {
            id: "1",
            client: CLIENT,
            agent: "0x6c6e5D82892b46382D24bca272da895Acd59dd76",
            amount: "6000000",
            acceptanceCriteriaHash:
              "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
            metadataUri: "ipfs://meta",
            deliverableUri: "",
            evidenceUri: "ipfs://evidence",
            status: 5,
            disputeId: "42",
            ruling: 2,
            disputedBy: CLIENT,
          };
        },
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
    const taskId = planned.body.task.id as string;
    await server.request(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    await waitForStatus(server.request, taskId, "submitted");

    const disputed = await server.request(`/api/tasks/${taskId}/dispute`, {
      method: "POST",
      body: JSON.stringify({
        txHash: TX,
        evidenceUri: "ipfs://evidence",
        raisedBy: CLIENT,
      }),
    });
    assert.equal(disputed.status, 200);
    assert.equal(disputed.body.task.status, "disputed");
    assert.equal(disputed.body.task.dispute.evidenceUri, "ipfs://bafyTestCid");

    const ruled = await server.request(`/api/tasks/${taskId}/ruling`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, disputeId: "42", ruling: 2 }),
    });
    assert.equal(ruled.status, 200);
    assert.equal(ruled.body.task.status, "refunded");
    assert.equal(ruled.body.task.dispute.ruling, 2);
  });

  it("rejects confirm-funded when chain verification fails", async () => {
    installMocks({
      chain: {
        async verifyCreateTask() {
          throw Object.assign(new Error("bad receipt"), { status: 400, code: "TX_NOT_FOUND" });
        },
      },
    });
    const { HttpError } = await import("../src/errors");
    installMocks({
      chain: {
        async verifyCreateTask() {
          throw new HttpError(400, "TX_NOT_FOUND", "Transaction was not found on Arbitrum Sepolia");
        },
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
    const result = await server.request(`/api/tasks/${planned.body.task.id}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "TX_NOT_FOUND");
  });
});
