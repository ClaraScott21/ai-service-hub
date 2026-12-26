/**
 * AgentTrust frozen shared types and chain constants.
 *
 * Ownership: Member 3 owns this file after the bootstrap PR.
 * Other members MUST NOT edit it without team agreement.
 * Frontend and backend import from this file. Do not duplicate these types.
 *
 * Network: Arbitrum Sepolia (chainId 421614). Testnets only. Never real funds.
 */

export const CHAIN_CONFIG = {
  chainId: 421614,
  chainName: "Arbitrum Sepolia",
  rpcUrl: "https://sepolia-rollup.arbitrum.io/rpc",
  explorerUrl: "https://sepolia.arbiscan.io",
  klerosCourtUrl: "https://v2-testnet.kleros.builders",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  usdcAddress: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d",
  usdcDecimals: 6,
  usdcSymbol: "USDC",
  kleros: {
    klerosCore: "0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479",
    disputeResolver: "0xed31bEE8b1F7cE89E93033C0d3B2ccF4cEb27652",
    evidenceModule: "0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397",
    courtId: 8,
    courtName: "Agentic Commerce Court",
    minJurors: 3,
    disputeKitId: 1,
    rulingOptions: 2,
  },
  demoWallets: {
    client: "0xefef200D2b22968fa219B21Ae032713F4799eBD5",
    agent: "0x6c6e5D82892b46382D24bca272da895Acd59dd76",
  },
  escrowAddress: "0x94cA73ac89Dd505691e2CC50E221b8f5762d3601",
} as const;

export type Address = `0x${string}`;
export type Hex = `0x${string}`;

/** On-chain AgentTrustEscrow.TaskStatus — keep in sync with the Solidity enum. */
export enum EscrowTaskStatus {
  None = 0,
  Funded = 1,
  Submitted = 2,
  Disputed = 3,
  Released = 4,
  Refunded = 5,
}

/** Off-chain task lifecycle used by the REST API and UI. */
export enum TaskStatus {
  Draft = "draft",
  Planned = "planned",
  AwaitingFunding = "awaiting_funding",
  Funded = "funded",
  Running = "running",
  Submitted = "submitted",
  Approved = "approved",
  Disputed = "disputed",
  Released = "released",
  Refunded = "refunded",
  Failed = "failed",
}

export enum SubtaskStatus {
  Pending = "pending",
  Assigned = "assigned",
  Running = "running",
  Completed = "completed",
  Failed = "failed",
  Disputed = "disputed",
}

export enum AgentStatus {
  Idle = "idle",
  Busy = "busy",
  Offline = "offline",
}

export enum AgentCategory {
  Frontend = "frontend",
  Design = "design",
  Backend = "backend",
  Testing = "testing",
  Marketing = "marketing",
  Research = "research",
  Security = "security",
  Data = "data",
  Writing = "writing",
  Other = "other",
  Orchestrator = "orchestrator",
}

export enum DisputeRuling {
  RefuseToArbitrate = 0,
  AgentWins = 1,
  ClientWins = 2,
}

export enum DisputeStatus {
  None = "none",
  Open = "open",
  Ruled = "ruled",
  Executed = "executed",
}

export interface AgentProfile {
  id: string;
  name: string;
  description: string;
  category: AgentCategory;
  capabilities: string[];
  /** Price in USDC base units (6 decimals). Example: 1 USDC = "1000000". */
  priceUsdc: string;
  reputation: number;
  status: AgentStatus;
  walletAddress: Address;
  /** Present only for the owner after a wallet signature. Public lists omit this field. */
  endpointUrl?: string;
}

export interface AgentMessage {
  taskId: string;
  fromAgent: string;
  toAgent: string;
  action: string;
  requirements?: Record<string, unknown>;
  budgetUsdc?: string;
  status?: string;
  deliverable?: Deliverable;
  summary?: string;
  evidence?: string[];
}

export interface Deliverable {
  type: "website" | "api" | "design" | "test-report" | "other";
  location: string;
  previewUrl?: string;
  summary: string;
  verified: boolean;
}

export interface Subtask {
  id: string;
  taskId: string;
  assignedAgent: string;
  description: string;
  /** Price in USDC base units (6 decimals). */
  priceUsdc: string;
  status: SubtaskStatus;
  result?: Deliverable;
  hiredByAgentId?: string;
}

export interface DisputeRecord {
  id: string;
  taskId: string;
  onChainTaskId?: string;
  disputeId?: string;
  raisedBy: Address;
  evidenceUri: string;
  status: DisputeStatus;
  ruling?: DisputeRuling;
  klerosCaseUrl?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface TaskRecord {
  id: string;
  clientWallet: Address;
  description: string;
  /** Budget in USDC base units (6 decimals). */
  budgetUsdc: string;
  quotedPriceUsdc?: string;
  status: TaskStatus;
  selectedAgents: string[];
  subtasks: Subtask[];
  deliverables: Deliverable[];
  acceptanceCriteria: string;
  acceptanceCriteriaHash?: Hex;
  /** Minutes that the client gave the agents. The time starts when the payment is confirmed. */
  deliveryMinutes?: 10 | 30 | 60;
  /** ISO time. Missing before payment, and when the escrow has no refundFailedTask. */
  deliveryDeadline?: string;
  /** Sent refundFailedTask transaction. Only status "refunded" means that it succeeded. */
  refundTxHash?: Hex;
  metadataUri?: string;
  escrowAddress?: Address;
  onChainTaskId?: string;
  fundTxHash?: Hex;
  approveTxHash?: Hex;
  disputeTxHash?: Hex;
  dispute?: DisputeRecord;
  createdAt: string;
  updatedAt: string;
}

export interface OnChainTask {
  id: string;
  client: Address;
  agent: Address;
  amount: string;
  acceptanceCriteriaHash: Hex;
  metadataUri: string;
  deliverableUri: string;
  evidenceUri: string;
  status: EscrowTaskStatus;
  disputeId: string;
  ruling: number;
  disputedBy: Address;
}

/* -------------------------------------------------------------------------- */
/* REST API contract                                                          */
/* Base URL: http://localhost:3001                                            */
/* All JSON. USDC amounts are strings in 6-decimal base units.                 */
/* -------------------------------------------------------------------------- */

/** GET /api/health */
export interface HealthResponse {
  ok: true;
  service: "agenttrust-backend";
  network: "arbitrum-sepolia";
  chainId: 421614;
}

/** GET /api/agents */
export interface ListAgentsResponse {
  agents: AgentProfile[];
}

/** POST /api/agents
 *  Body: RegisterAgentRequest
 *  Registers an external developer agent. Returns 201 with the listed profile.
 */
export interface RegisterAgentRequest {
  name: string;
  description: string;
  category: AgentCategory;
  capabilities: string[];
  /** Price in USDC base units (6 decimals). */
  priceUsdc: string;
  walletAddress: Address;
  endpointUrl: string;
  /** EVM personal_sign hex signature of `buildAgentAuthMessage("register", walletAddress, timestamp)`. */
  signature: Hex;
  /** Unix milliseconds included in the signed message. */
  timestamp: number;
}

export interface RegisterAgentResponse {
  agent: AgentProfile;
}

/**
 * Developer-agent wallet authorization for register, private reads, PATCH, and DELETE.
 *
 * Sign this exact UTF-8 string with the agent's currently registered wallet
 * (wagmi `signMessageAsync({ message })`). Timestamp is Unix milliseconds.
 * The backend accepts a signature for `AGENT_AUTH_MAX_AGE_MS` (5 minutes)
 * and a small future clock skew of `AGENT_AUTH_CLOCK_SKEW_MS`.
 *
 * Example:
 *   AgentTrust developer agent authorization
 *   Action: update
 *   Agent ID: dev_copy_agent_a1b2c3
 *   Timestamp: 1735200000000
 */
export const AGENT_AUTH_ACTIONS = ["register", "view", "update", "delete"] as const;
export type AgentAuthAction = (typeof AGENT_AUTH_ACTIONS)[number];
export const AGENT_AUTH_MAX_AGE_MS = 5 * 60 * 1000;
export const AGENT_AUTH_CLOCK_SKEW_MS = 60 * 1000;

export function buildAgentAuthMessage(
  action: AgentAuthAction,
  agentId: string,
  timestamp: number
): string {
  return [
    "AgentTrust developer agent authorization",
    `Action: ${action}`,
    `Agent ID: ${agentId}`,
    `Timestamp: ${timestamp}`,
  ].join("\n");
}

/** GET /api/agents/:id/jobs */
export interface AgentJobSummary {
  taskId: string;
  onChainTaskId: string;
  /** This agent's price in the funded job, USDC base units (6 decimals). */
  priceUsdc: string;
  status: TaskStatus;
  createdAt: string;
}

export interface ListAgentJobsResponse {
  jobs: AgentJobSummary[];
}

/** PATCH /api/agents/:id
 *  Body: UpdateAgentRequest
 *  Edits a registered developer agent. Requires a wallet signature from the
 *  agent's current walletAddress. Built-in agents cannot be edited.
 */
export interface UpdateAgentRequest {
  name?: string;
  description?: string;
  category?: AgentCategory;
  capabilities?: string[];
  /** Price in USDC base units (6 decimals). */
  priceUsdc?: string;
  walletAddress?: Address;
  endpointUrl?: string;
  /** EVM personal_sign hex signature of `buildAgentAuthMessage("update", id, timestamp)`. */
  signature: Hex;
  /** Unix milliseconds included in the signed message. */
  timestamp: number;
}

export interface UpdateAgentResponse {
  agent: AgentProfile;
}

/** DELETE /api/agents/:id
 *  Body and/or headers: DeleteAgentRequest
 *  Removes a registered developer agent. Requires a wallet signature from the
 *  agent's registered walletAddress. Built-in agents cannot be deleted.
 *  Headers: `x-agent-signature`, `x-agent-timestamp`.
 */
export interface DeleteAgentRequest {
  /** EVM personal_sign hex signature of `buildAgentAuthMessage("delete", id, timestamp)`. */
  signature?: Hex;
  /** Unix milliseconds included in the signed message. */
  timestamp?: number;
}

export interface DeleteAgentResponse {
  deleted: true;
  id: string;
}

/** POST /api/tasks/plan
 *  Body: PlanTaskRequest
 *  Creates a task, runs Orchestrator decomposition, returns the plan and quote.
 *  Does not move funds. Client still has to fund escrow on-chain.
 */
export interface PlanTaskRequest {
  clientWallet: Address;
  description: string;
  budgetUsdc: string;
  acceptanceCriteria: string;
  /** Delivery deadline in minutes. The backend uses 30 when it is missing. */
  deliveryMinutes?: 10 | 30 | 60;
  /** EVM personal_sign hex signature of `buildClientPlanMessage(clientWallet, timestamp)`. */
  signature: Hex;
  /** Unix milliseconds included in the signed message. */
  timestamp: number;
}

export function buildClientPlanMessage(clientWallet: string, timestamp: number): string {
  return [
    "AgentTrust client task authorization",
    "Action: plan",
    `Wallet: ${clientWallet}`,
    `Timestamp: ${timestamp}`,
  ].join("\n");
}

export interface PlanTaskResponse {
  task: TaskRecord;
}

/** POST /api/tasks/:id/confirm-funded
 *  Body: ConfirmFundedRequest
 *  Called after the client createTask tx is mined. Backend verifies the receipt
 *  on Arbitrum Sepolia before marking the task Funded. Never trust the client.
 */
export interface ConfirmFundedRequest {
  txHash: Hex;
  escrowAddress: Address;
  onChainTaskId: string;
}

export interface ConfirmFundedResponse {
  task: TaskRecord;
}

/** GET /api/tasks/:id */
export interface GetTaskResponse {
  task: TaskRecord;
  messages?: AgentMessage[];
}

/** POST /api/tasks/:id/approve
 *  Body: ApproveTaskRequest
 *  Records the client's on-chain approveWork tx after verifying the receipt.
 */
export interface ApproveTaskRequest {
  txHash: Hex;
}

export interface ApproveTaskResponse {
  task: TaskRecord;
}

/** POST /api/tasks/:id/dispute
 *  Body: DisputeTaskRequest
 *  Records the on-chain raiseDispute tx after verifying the receipt.
 */
export interface DisputeTaskRequest {
  txHash: Hex;
  evidenceUri: string;
  raisedBy: Address;
}

export interface DisputeTaskResponse {
  task: TaskRecord;
}

/** POST /api/tasks/:id/ruling
 *  Body: RulingTaskRequest
 *  Records a Kleros ruling after reading it from chain. Do not invent rulings.
 */
export interface RulingTaskRequest {
  txHash: Hex;
  disputeId: string;
  ruling: DisputeRuling;
}

export interface RulingTaskResponse {
  task: TaskRecord;
}

export interface ApiError {
  error: string;
  code: string;
  details?: unknown;
}

export const PRE_REGISTERED_AGENT_IDS = [
  "frontend_agent",
  "design_agent",
  "backend_agent",
  "testing_agent",
] as const;

export type PreRegisteredAgentId = (typeof PRE_REGISTERED_AGENT_IDS)[number];
