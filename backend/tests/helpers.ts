import http from "http";
import { AddressInfo } from "net";
import { createApp } from "../src/app";
import { resetAgentRegisterRateLimitForTests } from "../src/middleware/agentRegisterRateLimit";
import { resetPlanRateLimitForTests } from "../src/middleware/planRateLimit";
import { setChainVerifierForTests, type ChainVerifier } from "../src/services/chain";
import { setLlmClientForTests, type LlmClient } from "../src/services/llm";
import { setPinataClientForTests, type PinataClient } from "../src/services/pinata";
import { resetDeveloperAgentsForTests } from "../src/agents/registry";
import { taskStore } from "../src/store/memory";
import { resetTaskAccessForTests } from "../src/taskAccess";
import { reputationStore } from "../src/store/reputation";
import {
  EscrowTaskStatus,
  TaskStatus,
  type Hex,
  type OnChainTask,
  type TaskRecord,
  type AgentAuthAction,
  buildAgentAuthMessage,
  buildClientPlanMessage,
} from "../../shared/types";
import { privateKeyToAccount } from "viem/accounts";
import { createDispatchingLlm } from "./mock-site-llm";

export async function startOwnedWebhookServer() {
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    const text = Buffer.concat(chunks).toString("utf8");
    const parsed = text ? JSON.parse(text) : null;
    res.writeHead(200, { "content-type": "application/json" });
    if (parsed?.action === "verify_webhook") {
      res.end(JSON.stringify({ challenge: parsed.challenge }));
      return;
    }
    res.end(JSON.stringify({ status: "completed", summary: "unused" }));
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

export const TEST_DEVELOPER_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as const;
export const testDeveloper = privateKeyToAccount(TEST_DEVELOPER_KEY);

export async function signAgentAuth(
  action: AgentAuthAction,
  agentId: string,
  timestamp = Date.now(),
  account = testDeveloper
) {
  const message = buildAgentAuthMessage(action, agentId, timestamp);
  const signature = await account.signMessage({ message });
  return { signature, timestamp };
}

export async function signedRegistrationBody(
  fields: Record<string, unknown>,
  account = testDeveloper
) {
  const walletAddress = typeof fields.walletAddress === "string" ? fields.walletAddress : account.address;
  const auth = await signAgentAuth("register", walletAddress, Date.now(), account);
  return { ...fields, walletAddress, ...auth };
}

export const TEST_CLIENT_KEY =
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as const;
export const testClient = privateKeyToAccount(TEST_CLIENT_KEY);
export const CLIENT = testClient.address;

export async function signedPlanBody(fields: Record<string, unknown>) {
  const clientWallet = typeof fields.clientWallet === "string" ? fields.clientWallet : CLIENT;
  const timestamp = Date.now();
  const signature = await testClient.signMessage({
    message: buildClientPlanMessage(clientWallet, timestamp),
  });
  return { ...fields, clientWallet, signature, timestamp };
}
export const AGENT = "0x6c6e5D82892b46382D24bca272da895Acd59dd76";
export const ESCROW = "0x1111111111111111111111111111111111111111";
export const TX = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as Hex;

export const mockPlan = {
  summary: "Build a shoe store",
  selectedAgents: ["frontend_agent", "design_agent", "backend_agent", "testing_agent"],
  subtasks: [
    { assignedAgent: "backend_agent", description: "Write catalog and cart logic" },
    { assignedAgent: "frontend_agent", description: "Build listings, cart, and checkout" },
    { assignedAgent: "design_agent", description: "Create logo and brand assets" },
    { assignedAgent: "testing_agent", description: "Verify files and checkout" },
  ],
  acceptanceCriteria:
    "The storefront lists each product with its name and price, and checkout shows an order confirmation summary.",
};

export function installMocks(options?: {
  llm?: LlmClient;
  chain?: Partial<ChainVerifier>;
  pinata?: PinataClient;
}) {
  taskStore.resetForTests();
  reputationStore.resetForTests();
  resetDeveloperAgentsForTests();
  resetPlanRateLimitForTests();
  resetTaskAccessForTests();
  resetAgentRegisterRateLimitForTests();
  setLlmClientForTests(options?.llm || createDispatchingLlm(mockPlan));
  setPinataClientForTests(
    options?.pinata || {
      async pinJson() {
        return { cid: "bafyTestCid", uri: "ipfs://bafyTestCid" };
      },
    }
  );

  const baseTask = (overrides: Partial<OnChainTask> = {}): OnChainTask => ({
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
  });

  let onChainStatus = EscrowTaskStatus.Funded;
  let onChainEvidenceUri = "ipfs://evidence";
  let onChainDisputeId = "0";
  let onChainRuling = 0;
  let onChainDisputedBy: OnChainTask["disputedBy"] = "0x0000000000000000000000000000000000000000";

  const chain: ChainVerifier = {
    async verifyCreateTask(input) {
      onChainStatus = EscrowTaskStatus.Funded;
      return baseTask({
        amount: input.quotedPriceUsdc,
        acceptanceCriteriaHash: input.acceptanceCriteriaHash,
        client: input.clientWallet,
        status: EscrowTaskStatus.Funded,
      });
    },
    async verifyApprove() {
      onChainStatus = EscrowTaskStatus.Released;
      return baseTask({ status: EscrowTaskStatus.Released });
    },
    async verifyTimeoutClaim() {
      onChainStatus = EscrowTaskStatus.Released;
      return baseTask({ status: EscrowTaskStatus.Released });
    },
    async verifyDispute(input) {
      onChainStatus = EscrowTaskStatus.Disputed;
      onChainEvidenceUri = input.evidenceUri;
      onChainDisputeId = "42";
      onChainDisputedBy = input.raisedBy;
      return baseTask({
        status: EscrowTaskStatus.Disputed,
        disputeId: "42",
        evidenceUri: input.evidenceUri,
        disputedBy: input.raisedBy,
      });
    },
    async readRuling() {
      onChainStatus = EscrowTaskStatus.Released;
      onChainDisputeId = "42";
      onChainRuling = 1;
      return baseTask({
        status: EscrowTaskStatus.Released,
        disputeId: "42",
        ruling: 1,
      });
    },
    async readTask() {
      return baseTask({
        status: onChainStatus,
        evidenceUri: onChainEvidenceUri,
        disputeId: onChainDisputeId,
        ruling: onChainRuling,
        disputedBy: onChainDisputedBy,
      });
    },
    async submitWorkIfConfigured() {
      onChainStatus = EscrowTaskStatus.Submitted;
      return TX;
    },
    // The live escrow has no refundFailedTask yet, so this is off unless a test turns it on.
    async supportsRefund() {
      return false;
    },
    async sendRefundIfConfigured() {
      throw new Error("sendRefundIfConfigured is not mocked in this test");
    },
    async waitForRefund() {
      return "success";
    },
    async refundTxState() {
      return "success";
    },
    ...options?.chain,
  };
  setChainVerifierForTests(chain);
}

export async function startTestServer() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const accessTokens = new Map<string, string>();

  async function request(path: string, init?: RequestInit) {
    const method = (init?.method || "GET").toUpperCase();
    const taskMatch = path.match(/^\/api\/tasks\/([^/?]+)/);
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...((init?.headers as Record<string, string> | undefined) || {}),
    };
    if (taskMatch && accessTokens.has(taskMatch[1]) && !headers["x-task-access-token"]) {
      headers["x-task-access-token"] = accessTokens.get(taskMatch[1])!;
    }
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });
    const text = await response.text();
    const body = text ? JSON.parse(text) : null;
    const issued = response.headers.get("x-task-access-token");
    if (issued && body?.task?.id) accessTokens.set(body.task.id, issued);
    return { status: response.status, body, headers: response.headers };
  }

  async function close() {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }

  return { baseUrl, request, close };
}

export function seedTask(taskId: string, overrides: Partial<TaskRecord> = {}): TaskRecord {
  const now = new Date().toISOString();
  return taskStore.set({
    id: taskId,
    clientWallet: CLIENT,
    description: "Build a specialty coffee shop website with menu, cart, and order confirmation.",
    budgetUsdc: "10000000",
    quotedPriceUsdc: "6000000",
    status: TaskStatus.Running,
    selectedAgents: ["frontend_agent", "design_agent", "backend_agent", "testing_agent"],
    subtasks: [],
    deliverables: [],
    acceptanceCriteria: "The menu lists each item with its name and price, cart updates quantity, and checkout shows an order confirmation.",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

export async function waitForStatus(
  request: (path: string, init?: RequestInit) => Promise<{ status: number; body: any }>,
  taskId: string,
  wanted: string,
  timeoutMs = 8000
) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = await request(`/api/tasks/${taskId}`);
    if (result.body?.task?.status === wanted) return result.body.task;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for task ${taskId} to reach ${wanted}`);
}
