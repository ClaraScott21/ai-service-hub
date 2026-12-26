import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { HttpError } from "../src/errors";
import { resetPlanRateLimitForTests } from "../src/middleware/planRateLimit";
import { reputationStore } from "../src/store/reputation";
import { EscrowTaskStatus, type Hex, type OnChainTask } from "../../shared/types";
import {
  AGENT,
  CLIENT,
  ESCROW,
  TX,
  installMocks,
  signedPlanBody, startTestServer,
  waitForStatus,
} from "./helpers";

const TX2 = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" as Hex;
const TX_UPPER = "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" as Hex;

function fundedTask(overrides: Partial<OnChainTask> = {}): OnChainTask {
  return {
    id: "1",
    client: CLIENT,
    agent: AGENT,
    amount: "6000000",
    acceptanceCriteriaHash: "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    metadataUri: "ipfs://meta",
    deliverableUri: "",
    evidenceUri: "ipfs://evidence",
    status: EscrowTaskStatus.Funded,
    disputeId: "0",
    ruling: 0,
    disputedBy: "0x0000000000000000000000000000000000000000",
    ...overrides,
  };
}

async function planTask(server: Awaited<ReturnType<typeof startTestServer>>) {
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
  return {
    taskId: planned.body.task.id as string,
    token: planned.headers.get("x-task-access-token") || "",
  };
}

async function waitForVerifiedRunning(
  request: (path: string, init?: RequestInit) => Promise<{ status: number; body: any }>,
  taskId: string,
  timeoutMs = 8000
) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = await request(`/api/tasks/${taskId}`);
    const task = result.body?.task;
    const verified =
      Array.isArray(task?.deliverables) &&
      task.deliverables.length > 0 &&
      task.deliverables.every((item: { verified: boolean }) => item.verified);
    const pending = (result.body?.messages || []).some(
      (message: { action: string }) => message.action === "submit_work_pending"
    );
    if (verified && pending) return result.body;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for verified deliverables on ${taskId}`);
}

describe("QA fixes", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it("does not mark submitted when AGENT_PRIVATE_KEY is missing and escrow stays Funded", async () => {
    installMocks({
      chain: {
        async submitWorkIfConfigured() {
          return null;
        },
        async readTask() {
          return fundedTask({ status: EscrowTaskStatus.Funded });
        },
      },
    });

    const { taskId, token } = await planTask(server);
    const funded = await server.request(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    assert.equal(funded.status, 200);

    const live = await waitForVerifiedRunning(server.request, taskId);
    assert.equal(live.task.status, "running");
    assert.equal(live.task.deliverables.every((item: { verified: boolean }) => item.verified), true);
    assert.match(
      live.messages.find((message: { action: string }) => message.action === "submit_work_pending")
        .summary,
      /submitWork has not landed yet/
    );

    const preview = await fetch(`${server.baseUrl}/preview/${taskId}/${token}/`);
    assert.equal(preview.status, 200);

    const approve = await server.request(`/api/tasks/${taskId}/approve`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX }),
    });
    assert.equal(approve.status, 409);
    assert.equal(approve.body.code, "INVALID_STATUS");
  });

  it("keeps verified deliverables when submitWork fails, then syncs Submitted from chain", async () => {
    let onChainStatus = EscrowTaskStatus.Funded;
    installMocks({
      chain: {
        async submitWorkIfConfigured() {
          throw new HttpError(502, "SUBMIT_WORK_FAILED", "submitWork transaction failed");
        },
        async readTask() {
          return fundedTask({ status: onChainStatus });
        },
      },
    });

    const taskId = (await planTask(server)).taskId;
    await server.request(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });

    const live = await waitForVerifiedRunning(server.request, taskId);
    assert.equal(live.task.status, "running");
    assert.match(
      live.messages.find((message: { action: string }) => message.action === "submit_work_pending")
        .evidence[0],
      /submitWork transaction failed/
    );

    onChainStatus = EscrowTaskStatus.Submitted;
    const synced = await server.request(`/api/tasks/${taskId}`);
    assert.equal(synced.body.task.status, "submitted");
  });

  it("rejects reused funding txHash and onChainTaskId, and allows same-task retry", async () => {
    installMocks();
    const firstId = (await planTask(server)).taskId;
    const secondId = (await planTask(server)).taskId;

    const first = await server.request(`/api/tasks/${firstId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    assert.equal(first.status, 200);

    const retry = await server.request(`/api/tasks/${firstId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.task.id, firstId);
    assert.equal(retry.body.task.fundTxHash, TX);

    const reusedTx = await server.request(`/api/tasks/${secondId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX_UPPER, escrowAddress: ESCROW, onChainTaskId: "2" }),
    });
    assert.equal(reusedTx.status, 409);
    assert.equal(reusedTx.body.code, "FUNDING_TX_ALREADY_USED");

    const reusedOnChain = await server.request(`/api/tasks/${secondId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX2, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    assert.equal(reusedOnChain.status, 409);
    assert.equal(reusedOnChain.body.code, "ON_CHAIN_TASK_ALREADY_BOUND");
  });

  it("records a verified on-chain dispute even when Pinata pinning fails", async () => {
    installMocks({
      pinata: {
        async pinJson() {
          throw new HttpError(
            503,
            "PINATA_NOT_CONFIGURED",
            "PINATA_JWT is not set in backend/.env. Dispute evidence was not pinned."
          );
        },
      },
    });

    const taskId = (await planTask(server)).taskId;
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
    assert.equal(disputed.body.task.dispute.evidenceUri, "ipfs://evidence");
    assert.match(disputed.body.warning, /Pinata pinning failed/);
  });

  it("syncs claimAfterTimeout through approve and GET without double-counting reputation", async () => {
    installMocks({
      chain: {
        async verifyApprove() {
          throw new HttpError(400, "APPROVE_EVENT_MISSING", "Receipt does not contain a WorkApproved event");
        },
        async verifyTimeoutClaim() {
          return fundedTask({ status: EscrowTaskStatus.Released });
        },
      },
    });

    const taskId = (await planTask(server)).taskId;
    await server.request(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    await waitForStatus(server.request, taskId, "submitted");

    const before = reputationStore.get("frontend_agent");
    const claimed = await server.request(`/api/tasks/${taskId}/approve`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX2 }),
    });
    assert.equal(claimed.status, 200);
    assert.equal(claimed.body.task.status, "released");
    assert.equal(claimed.body.task.approveTxHash, TX2);
    assert.equal(reputationStore.get("frontend_agent"), before + 5);

    const again = await server.request(`/api/tasks/${taskId}/approve`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX2 }),
    });
    assert.equal(again.status, 200);
    assert.equal(again.body.task.status, "released");
    assert.equal(reputationStore.get("frontend_agent"), before + 5);
  });

  it("syncs TimeoutClaimed Released state on GET once", async () => {
    let onChainStatus = EscrowTaskStatus.Submitted;
    installMocks({
      chain: {
        async readTask() {
          return fundedTask({ status: onChainStatus });
        },
        async submitWorkIfConfigured() {
          onChainStatus = EscrowTaskStatus.Submitted;
          return TX;
        },
      },
    });

    const taskId = (await planTask(server)).taskId;
    await server.request(`/api/tasks/${taskId}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    await waitForStatus(server.request, taskId, "submitted");

    const before = reputationStore.get("testing_agent");
    onChainStatus = EscrowTaskStatus.Released;
    const synced = await server.request(`/api/tasks/${taskId}`);
    assert.equal(synced.body.task.status, "released");
    assert.equal(reputationStore.get("testing_agent"), before + 5);

    const again = await server.request(`/api/tasks/${taskId}`);
    assert.equal(again.body.task.status, "released");
    assert.equal(reputationStore.get("testing_agent"), before + 5);
  });

  it("rate-limits POST /api/tasks/plan with 429 RATE_LIMITED", async () => {
    const previousMax = process.env.PLAN_RATE_LIMIT_MAX;
    const previousWindow = process.env.PLAN_RATE_LIMIT_WINDOW_MS;
    process.env.PLAN_RATE_LIMIT_MAX = "2";
    process.env.PLAN_RATE_LIMIT_WINDOW_MS = "60000";
    installMocks();
    resetPlanRateLimitForTests();

    const payload = {
      method: "POST",
      body: JSON.stringify(await signedPlanBody({
        clientWallet: CLIENT,
        description: "Build a shoe store",
        budgetUsdc: "10000000",
        acceptanceCriteria: "Working cart and checkout.",
      }))
    };

    const first = await server.request("/api/tasks/plan", payload);
    const second = await server.request("/api/tasks/plan", payload);
    const third = await server.request("/api/tasks/plan", payload);

    if (previousMax === undefined) delete process.env.PLAN_RATE_LIMIT_MAX;
    else process.env.PLAN_RATE_LIMIT_MAX = previousMax;
    if (previousWindow === undefined) delete process.env.PLAN_RATE_LIMIT_WINDOW_MS;
    else process.env.PLAN_RATE_LIMIT_WINDOW_MS = previousWindow;
    resetPlanRateLimitForTests();

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(third.status, 429);
    assert.equal(third.body.code, "RATE_LIMITED");
    assert.ok(third.headers.get("retry-after"));
  });
});
