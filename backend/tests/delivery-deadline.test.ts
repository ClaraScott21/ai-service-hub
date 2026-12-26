import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { EscrowTaskStatus, TaskStatus, type Hex, type OnChainTask } from "../../shared/types";
import { settleDelivery } from "../src/services/delivery";
import type { ChainVerifier } from "../src/services/chain";
import type { LlmClient } from "../src/services/llm";
import { taskStore } from "../src/store/memory";
import {
  AGENT,
  CLIENT,
  ESCROW,
  TX,
  installMocks,
  mockPlan,
  seedTask,
  signedPlanBody,
  startTestServer,
  waitForStatus,
} from "./helpers";
import { createDispatchingLlm } from "./mock-site-llm";

const REFUND_TX = `0x${"c".repeat(64)}` as Hex;
const PAST = () => new Date(Date.now() - 1_000).toISOString();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Behaves like the escrow: submitWork and refundFailedTask only work while the task is Funded. */
function fakeEscrow(overrides: Partial<ChainVerifier> = {}) {
  const calls = { submitWork: 0, refund: 0, paidBack: 0 };
  const state = { status: EscrowTaskStatus.Funded };
  const task = (): OnChainTask => ({
    id: "1",
    client: CLIENT,
    agent: AGENT,
    amount: "6000000",
    acceptanceCriteriaHash: `0x${"b".repeat(64)}`,
    metadataUri: "",
    deliverableUri: "",
    evidenceUri: "",
    status: state.status,
    disputeId: "0",
    ruling: 0,
    disputedBy: "0x0000000000000000000000000000000000000000",
  });
  const chain: Partial<ChainVerifier> = {
    async verifyCreateTask() {
      return task();
    },
    async readTask() {
      return task();
    },
    async supportsRefund() {
      return true;
    },
    async submitWorkIfConfigured() {
      calls.submitWork++;
      if (state.status !== EscrowTaskStatus.Funded) throw new Error("InvalidStatus");
      state.status = EscrowTaskStatus.Submitted;
      return TX;
    },
    async sendRefundIfConfigured() {
      calls.refund++;
      await sleep(20);
      if (state.status !== EscrowTaskStatus.Funded) throw new Error("InvalidStatus");
      return REFUND_TX;
    },
    async waitForRefund() {
      if (state.status !== EscrowTaskStatus.Funded) return "reverted";
      state.status = EscrowTaskStatus.Refunded;
      calls.paidBack++;
      return "success";
    },
    ...overrides,
  };
  return { calls, state, chain };
}

/** Planning works at once. The agents wait until `release` is called. */
function gatedLlm(afterGate?: () => void) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const real = createDispatchingLlm(mockPlan) as unknown as Record<string, (...args: unknown[]) => unknown>;
  let isPlanned = false;
  const llm = new Proxy(real, {
    get(target, name: string) {
      if (typeof target[name] !== "function") return target[name];
      return async (...args: unknown[]) => {
        if (isPlanned) {
          await gate;
          afterGate?.();
        }
        isPlanned = true;
        return target[name](...args);
      };
    },
  }) as unknown as LlmClient;
  return { llm, release: () => release() };
}

describe("delivery deadline and refund", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  before(async () => {
    installMocks();
    server = await startTestServer();
  });
  after(async () => {
    await server.close();
  });

  async function plan(extra: Record<string, unknown> = {}) {
    return server.request("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(
        await signedPlanBody({
          description: "Build me an online shoe store with product listings, a cart, and checkout.",
          budgetUsdc: "10000000",
          acceptanceCriteria: "Working cart and checkout.",
          ...extra,
        })
      ),
    });
  }
  async function planAndFund(extra?: Record<string, unknown>) {
    const planned = await plan(extra);
    assert.equal(planned.status, 201);
    const id = planned.body.task.id as string;
    const funded = await server.request(`/api/tasks/${id}/confirm-funded`, {
      method: "POST",
      body: JSON.stringify({ txHash: TX, escrowAddress: ESCROW, onChainTaskId: "1" }),
    });
    assert.equal(funded.status, 200);
    return { id, funded: funded.body.task };
  }
  const makeLate = (id: string) =>
    taskStore.set({ ...taskStore.get(id)!, deliveryDeadline: PAST() });
  const lateTask = (id: string, extra = {}) =>
    seedTask(id, {
      escrowAddress: ESCROW,
      onChainTaskId: "1",
      deliveryMinutes: 10,
      deliveryDeadline: PAST(),
      ...extra,
    });

  it("saves 10, 30 or 60 minutes, uses 30 by default, and refuses other values", async () => {
    installMocks();
    assert.equal((await plan()).body.task.deliveryMinutes, 30);
    for (const minutes of [10, 30, 60]) {
      const result = await plan({ deliveryMinutes: minutes });
      assert.equal(result.body.task.deliveryMinutes, minutes);
      assert.equal(result.body.task.deliveryDeadline, undefined, "the time starts after payment");
    }
    for (const bad of [5, "30", 0, 30.5]) {
      const result = await plan({ deliveryMinutes: bad });
      assert.equal(result.status, 400);
      assert.equal(result.body.code, "INVALID_DEADLINE");
    }
  });

  it("on time: submits the work and never refunds it, also after the deadline", async () => {
    const escrow = fakeEscrow();
    installMocks({ chain: escrow.chain });
    const start = Date.now();
    const { id, funded } = await planAndFund({ deliveryMinutes: 10 });
    const left = Date.parse(funded.deliveryDeadline) - start;
    assert.ok(left >= 600_000 && left < 605_000, `10 minutes, got ${left}`);
    await waitForStatus(server.request, id, "submitted");

    makeLate(id);
    const later = await server.request(`/api/tasks/${id}`);
    assert.equal(later.body.task.status, "submitted");
    assert.deepEqual(escrow.calls, { submitWork: 1, refund: 0, paidBack: 0 });
  });

  it("late: loading the task refunds it, and the slow agents never submit", async () => {
    const escrow = fakeEscrow();
    const agents = gatedLlm();
    installMocks({ chain: escrow.chain, llm: agents.llm });
    const { id } = await planAndFund();
    makeLate(id);

    const loaded = await server.request(`/api/tasks/${id}`);
    assert.equal(loaded.body.task.status, "refunded");
    assert.equal(loaded.body.task.refundTxHash, REFUND_TX);

    agents.release();
    await sleep(400);
    const end = await server.request(`/api/tasks/${id}`);
    assert.equal(end.body.task.status, "refunded");
    assert.deepEqual(escrow.calls, { submitWork: 0, refund: 1, paidBack: 1 });
  });

  it("late: checks again before submitWork when nobody loads the task", async () => {
    const escrow = fakeEscrow();
    let id = "";
    const agents = gatedLlm(() => {
      if (taskStore.get(id)?.status === TaskStatus.Running) makeLate(id);
    });
    installMocks({ chain: escrow.chain, llm: agents.llm });
    ({ id } = await planAndFund());
    agents.release();
    for (let i = 0; i < 100 && taskStore.get(id)!.status !== TaskStatus.Refunded; i++) await sleep(20);
    assert.equal(taskStore.get(id)!.status, TaskStatus.Refunded);
    assert.deepEqual(escrow.calls, { submitWork: 0, refund: 1, paidBack: 1 });
  });

  it("agent error: refunds at once, because no work can come", async () => {
    const escrow = fakeEscrow();
    const agents = gatedLlm(() => {
      throw new Error("TEST agent crashed");
    });
    installMocks({ chain: escrow.chain, llm: agents.llm });
    const { id } = await planAndFund();
    agents.release();
    const task = await waitForStatus(server.request, id, "refunded");
    assert.equal(task.refundTxHash, REFUND_TX);
    assert.deepEqual(escrow.calls, { submitWork: 0, refund: 1, paidBack: 1 });
  });

  it("agent error after a deadline refund does not change the status back", async () => {
    const escrow = fakeEscrow();
    const agents = gatedLlm(() => {
      throw new Error("TEST agent crashed late");
    });
    installMocks({ chain: escrow.chain, llm: agents.llm });
    const { id } = await planAndFund();
    makeLate(id);
    await server.request(`/api/tasks/${id}`);
    agents.release();
    await sleep(200);
    assert.equal(taskStore.get(id)!.status, TaskStatus.Refunded);
    assert.equal(escrow.calls.paidBack, 1);
  });

  it("double refund: many loads at the same time send one refund", async () => {
    const escrow = fakeEscrow();
    installMocks({ chain: escrow.chain });
    lateTask("task_double");
    await Promise.all(Array.from({ length: 8 }, () => settleDelivery("task_double")));
    await settleDelivery("task_double");
    assert.equal(taskStore.get("task_double")!.status, TaskStatus.Refunded);
    assert.deepEqual(escrow.calls, { submitWork: 0, refund: 1, paidBack: 1 });
  });

  it("double refund: another server already refunded, so none is sent", async () => {
    const escrow = fakeEscrow();
    escrow.state.status = EscrowTaskStatus.Refunded;
    installMocks({ chain: escrow.chain });
    lateTask("task_other-server");
    await settleDelivery("task_other-server");
    assert.equal(taskStore.get("task_other-server")!.status, TaskStatus.Refunded);
    assert.equal(escrow.calls.refund, 0);
  });

  it("double refund: a refund that is still pending is not sent again or shown as refunded", async () => {
    let txState: "pending" | "success" = "pending";
    const escrow = fakeEscrow({
      async waitForRefund() {
        return "pending";
      },
      async refundTxState() {
        return txState;
      },
    });
    installMocks({ chain: escrow.chain });
    lateTask("task_pending");
    for (let i = 0; i < 3; i++) {
      await settleDelivery("task_pending");
      assert.equal(taskStore.get("task_pending")!.status, TaskStatus.Failed);
    }
    txState = "success";
    escrow.state.status = EscrowTaskStatus.Refunded;
    await settleDelivery("task_pending");
    assert.equal(taskStore.get("task_pending")!.status, TaskStatus.Refunded);
    assert.equal(escrow.calls.refund, 1);
  });

  it("a failed refund transaction is not shown as refunded, and the next load tries again", async () => {
    let isBroken = true;
    const escrow = fakeEscrow({
      async refundTxState() {
        return "reverted";
      },
    });
    const wait = escrow.chain.waitForRefund!;
    escrow.chain.waitForRefund = async (hash) => (isBroken ? "reverted" : wait(hash));
    installMocks({ chain: escrow.chain });
    lateTask("task_retry");
    await settleDelivery("task_retry");
    await settleDelivery("task_retry");
    assert.equal(taskStore.get("task_retry")!.status, TaskStatus.Failed);
    const problems = taskStore.getMessages("task_retry").filter((item) => item.action === "refund_pending");
    assert.equal(problems.length, 1, "the same problem is written once");
    isBroken = false;
    await settleDelivery("task_retry");
    assert.equal(taskStore.get("task_retry")!.status, TaskStatus.Refunded);
    assert.equal(escrow.calls.paidBack, 1);
  });

  it("without AGENT_PRIVATE_KEY the task stays failed", async () => {
    const escrow = fakeEscrow({
      async sendRefundIfConfigured() {
        return null;
      },
    });
    installMocks({ chain: escrow.chain });
    lateTask("task_no-key");
    const task = await settleDelivery("task_no-key");
    assert.equal(task!.status, TaskStatus.Failed);
    assert.equal(task!.refundTxHash, undefined);
  });

  it("work that is already on-chain is not refunded", async () => {
    const escrow = fakeEscrow();
    escrow.state.status = EscrowTaskStatus.Submitted;
    installMocks({ chain: escrow.chain });
    lateTask("task_landed");
    assert.equal((await settleDelivery("task_landed"))!.status, TaskStatus.Submitted);
    assert.equal(escrow.calls.refund, 0);
  });

  it("when the escrow cannot be read, nothing is closed or sent", async () => {
    const escrow = fakeEscrow({
      async readTask() {
        throw new Error("RPC is down");
      },
    });
    installMocks({ chain: escrow.chain });
    lateTask("task_rpc");
    assert.equal((await settleDelivery("task_rpc"))!.status, TaskStatus.Running);
    assert.equal(escrow.calls.refund, 0);
  });

  it("escrow without refundFailedTask: the deadline stays off and the work is still submitted", async () => {
    for (const supportsRefund of [
      async () => false,
      async () => {
        throw new Error("RPC is down");
      },
    ]) {
      const escrow = fakeEscrow({ supportsRefund });
      installMocks({ chain: escrow.chain });
      const { id, funded } = await planAndFund({ deliveryMinutes: 10 });
      assert.equal(funded.deliveryMinutes, 10);
      assert.equal(funded.deliveryDeadline, undefined);
      await waitForStatus(server.request, id, "submitted");
      assert.deepEqual(escrow.calls, { submitWork: 1, refund: 0, paidBack: 0 });
    }
  });
});
