import { randomBytes } from "crypto";
import fs from "fs";
import path from "path";
import { isAddress } from "viem";
import {
  AgentCategory,
  AgentProfile,
  AgentStatus,
  CHAIN_CONFIG,
  PRE_REGISTERED_AGENT_IDS,
  type Address,
  type PreRegisteredAgentId,
} from "../../../shared/types";
import { DATA_ROOT, getMaxDeveloperAgents } from "../config";
import { HttpError } from "../errors";
import { deleteDeveloperAgentRecord, persistDeveloperAgentsSnapshot } from "../persist";
import { assertSafeEndpointUrl, verifyExternalAgentWebhook } from "../services/externalAgent";
import { DEVELOPER_STARTER_REPUTATION, reputationStore } from "../store/reputation";
import { requireUsdcAmount } from "../validation";

const agentWallet = CHAIN_CONFIG.demoWallets.agent;
const DEVELOPER_AGENTS_FILE = path.join(DATA_ROOT, "developer-agents.json");

const REGISTERABLE_CATEGORIES = [
  AgentCategory.Frontend,
  AgentCategory.Design,
  AgentCategory.Backend,
  AgentCategory.Testing,
  AgentCategory.Marketing,
  AgentCategory.Research,
  AgentCategory.Security,
  AgentCategory.Data,
  AgentCategory.Writing,
  AgentCategory.Other,
] as const;

const REGISTERABLE_CATEGORY_SET = new Set<string>(REGISTERABLE_CATEGORIES);

function formatRegisterableCategories(): string {
  const labels = [...REGISTERABLE_CATEGORIES];
  const last = labels.pop();
  return last ? `${labels.join(", ")}, or ${last}` : "";
}

const BASE_AGENTS: Omit<AgentProfile, "reputation" | "status">[] = [
  {
    id: "frontend_agent",
    name: "Frontend Agent",
    description: "Builds a custom interactive website for the client's task, including listings, forms, cart, or other requested UI.",
    category: AgentCategory.Frontend,
    capabilities: ["ui", "website", "interactive"],
    priceUsdc: "2000000",
    walletAddress: agentWallet,
  },
  {
    id: "design_agent",
    name: "Design Agent",
    description: "Produces a custom logo, brand identity, and stylesheet for the client's task.",
    category: AgentCategory.Design,
    capabilities: ["logo", "branding", "styling"],
    priceUsdc: "1000000",
    walletAddress: agentWallet,
  },
  {
    id: "backend_agent",
    name: "Backend Agent",
    description: "Writes domain-specific data and client-side state logic for the client's task.",
    category: AgentCategory.Backend,
    capabilities: ["data", "state", "client-logic"],
    priceUsdc: "2000000",
    walletAddress: agentWallet,
  },
  {
    id: "testing_agent",
    name: "Testing Agent",
    description: "Checks that generated website files exist, parse cleanly, and match the acceptance criteria.",
    category: AgentCategory.Testing,
    capabilities: ["verification", "preview", "acceptance-criteria"],
    priceUsdc: "1000000",
    walletAddress: agentWallet,
  },
];

export interface RegisteredDeveloperAgent {
  profile: Omit<AgentProfile, "reputation" | "status">;
  endpointUrl: string;
  webhookVerified?: boolean;
}

export type ListedAgent = AgentProfile & { endpointUrl?: string };

export interface RegisterAgentRequest {
  name: string;
  description: string;
  category: AgentCategory;
  capabilities: string[];
  priceUsdc: string;
  walletAddress: Address;
  endpointUrl: string;
}

const busy = new Set<string>();
const developerAgents = new Map<string, RegisteredDeveloperAgent>();

function persistDeveloperAgents(): void {
  const agents = [...developerAgents.values()];
  try {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
    fs.writeFileSync(DEVELOPER_AGENTS_FILE, JSON.stringify(agents, null, 2));
  } catch {
    // Keep the in-memory registry if the host filesystem cannot persist it.
  }
  persistDeveloperAgentsSnapshot(agents);
}

function isRegisteredDeveloperAgent(value: unknown): value is RegisteredDeveloperAgent {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<RegisteredDeveloperAgent>;
  const profile = record.profile;
  if (!profile || typeof profile.id !== "string") return false;
  if (isPreRegisteredAgentId(profile.id)) return false;
  if (typeof record.endpointUrl !== "string") return false;
  return true;
}

function toStoredDeveloperAgent(record: RegisteredDeveloperAgent): RegisteredDeveloperAgent {
  const profile = record.profile;
  return {
    profile: {
      id: profile.id,
      name: profile.name,
      description: profile.description,
      category: profile.category,
      capabilities: profile.capabilities,
      priceUsdc: profile.priceUsdc,
      walletAddress: profile.walletAddress,
    },
    endpointUrl: record.endpointUrl,
    webhookVerified: record.webhookVerified === true,
  };
}

function loadDeveloperAgents(): void {
  try {
    if (!fs.existsSync(DEVELOPER_AGENTS_FILE)) return;
    const parsed = JSON.parse(fs.readFileSync(DEVELOPER_AGENTS_FILE, "utf8")) as unknown;
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (!isRegisteredDeveloperAgent(item)) continue;
      developerAgents.set(item.profile.id, toStoredDeveloperAgent(item));
    }
  } catch {
    // Keep an empty developer registry if persisted files are unreadable.
  }
}

loadDeveloperAgents();

export function isPreRegisteredAgentId(id: string): id is PreRegisteredAgentId {
  return (PRE_REGISTERED_AGENT_IDS as readonly string[]).includes(id);
}

function toListedAgent(
  agent: Omit<AgentProfile, "reputation" | "status">,
  endpointUrl?: string
): ListedAgent {
  return {
    ...agent,
    reputation: reputationStore.get(agent.id),
    status: busy.has(agent.id) ? AgentStatus.Busy : AgentStatus.Idle,
    ...(endpointUrl ? { endpointUrl } : {}),
  };
}

export function getAgentById(id: string): ListedAgent | undefined {
  return listAgents().find((agent) => agent.id === id);
}

export function getDeveloperAgent(id: string): RegisteredDeveloperAgent | undefined {
  return developerAgents.get(id);
}

export function getAgentEndpointUrl(id: string): string | undefined {
  return developerAgents.get(id)?.endpointUrl;
}

export function isDeveloperWebhookVerified(id: string): boolean {
  return developerAgents.get(id)?.webhookVerified === true;
}

export function markDeveloperWebhookVerified(id: string): void {
  const current = developerAgents.get(id);
  if (!current) return;
  developerAgents.set(id, { ...current, webhookVerified: true });
  persistDeveloperAgents();
}

export function listDeveloperAgents(): RegisteredDeveloperAgent[] {
  return [...developerAgents.values()];
}

export function replaceDeveloperAgents(agents: RegisteredDeveloperAgent[]): void {
  developerAgents.clear();
  for (const agent of agents) {
    if (!isRegisteredDeveloperAgent(agent)) continue;
    developerAgents.set(agent.profile.id, toStoredDeveloperAgent(agent));
  }
  persistDeveloperAgents();
}

export function restoreDeveloperAgentsFromDatabase(agents: RegisteredDeveloperAgent[]): void {
  if (agents.length > 0) {
    replaceDeveloperAgents(agents);
    return;
  }
  if (developerAgents.size > 0) {
    persistDeveloperAgents();
  }
}

export function listAgents(): ListedAgent[] {
  return [
    ...BASE_AGENTS.map((agent) => toListedAgent(agent)),
    ...[...developerAgents.values()].map((agent) => toListedAgent(agent.profile)),
  ];
}

export function setAgentBusy(agentId: string, isBusy: boolean): void {
  if (isBusy) busy.add(agentId);
  else busy.delete(agentId);
}

export function quoteAgents(agentIds: string[]): string {
  let total = 0n;
  for (const id of agentIds) {
    const agent = getAgentById(id);
    if (!agent) {
      throw new Error(`Unknown agent ${id}`);
    }
    total += BigInt(agent.priceUsdc);
  }
  return total.toString();
}

function requireBoundedString(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} is required`);
  }
  const text = value.trim();
  if (text.length < min || text.length > max) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} must be ${min}-${max} characters`);
  }
  return text;
}

function parseCapabilities(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", "capabilities must be a non-empty string array");
  }
  if (value.length > 20) {
    throw new HttpError(400, "INVALID_REQUEST", "capabilities must contain at most 20 items");
  }
  return value.map((item, index) => {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new HttpError(400, "INVALID_REQUEST", `capabilities[${index}] must be a non-empty string`);
    }
    return item.trim();
  });
}

function parseCategory(value: unknown): AgentCategory {
  if (typeof value !== "string" || !REGISTERABLE_CATEGORY_SET.has(value)) {
    throw new HttpError(
      400,
      "INVALID_REQUEST",
      `category must be ${formatRegisterableCategories()}`
    );
  }
  return value as AgentCategory;
}

function parseWalletAddress(value: unknown): Address {
  if (typeof value !== "string" || !isAddress(value, { strict: false })) {
    throw new HttpError(400, "INVALID_ADDRESS", "walletAddress must be a 20-byte hex address");
  }
  return value as Address;
}

export async function parseRegisterAgentRequest(
  body: unknown
): Promise<Omit<RegisterAgentRequest, "signature" | "timestamp">> {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_REQUEST", "JSON body is required");
  }
  const input = body as Record<string, unknown>;
  const parsed = {
    name: requireBoundedString(input.name, "name", 2, 80),
    description: requireBoundedString(input.description, "description", 5, 500),
    category: parseCategory(input.category),
    capabilities: parseCapabilities(input.capabilities),
    priceUsdc: requireUsdcAmount(input.priceUsdc, "priceUsdc"),
    walletAddress: parseWalletAddress(input.walletAddress),
    endpointUrl: requireBoundedString(input.endpointUrl, "endpointUrl", 8, 2048),
  };
  await assertSafeEndpointUrl(parsed.endpointUrl);
  return parsed;
}

const EDITABLE_AGENT_FIELDS = [
  "name",
  "description",
  "category",
  "capabilities",
  "priceUsdc",
  "walletAddress",
  "endpointUrl",
] as const;

export interface UpdateDeveloperAgentFields {
  name?: string;
  description?: string;
  category?: AgentCategory;
  capabilities?: string[];
  priceUsdc?: string;
  walletAddress?: Address;
  endpointUrl?: string;
}

export async function parseUpdateAgentRequest(body: unknown): Promise<UpdateDeveloperAgentFields> {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_REQUEST", "JSON body is required");
  }
  const input = body as Record<string, unknown>;
  const patch: UpdateDeveloperAgentFields = {};

  if (input.name !== undefined) patch.name = requireBoundedString(input.name, "name", 2, 80);
  if (input.description !== undefined) {
    patch.description = requireBoundedString(input.description, "description", 5, 500);
  }
  if (input.category !== undefined) patch.category = parseCategory(input.category);
  if (input.capabilities !== undefined) patch.capabilities = parseCapabilities(input.capabilities);
  if (input.priceUsdc !== undefined) patch.priceUsdc = requireUsdcAmount(input.priceUsdc, "priceUsdc");
  if (input.walletAddress !== undefined) patch.walletAddress = parseWalletAddress(input.walletAddress);
  if (input.endpointUrl !== undefined) {
    patch.endpointUrl = requireBoundedString(input.endpointUrl, "endpointUrl", 8, 2048);
    await assertSafeEndpointUrl(patch.endpointUrl);
  }

  if (!EDITABLE_AGENT_FIELDS.some((field) => patch[field] !== undefined)) {
    throw new HttpError(400, "INVALID_REQUEST", "At least one editable agent field is required");
  }
  return patch;
}

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  return slug || "agent";
}

function allocateAgentId(name: string): string {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = `dev_${slugify(name)}_${randomBytes(3).toString("hex")}`;
    if (!getAgentById(id)) return id;
  }
  throw new HttpError(500, "AGENT_ID_COLLISION", "Could not allocate a unique agent id");
}

export async function registerDeveloperAgent(body: unknown): Promise<ListedAgent> {
  const request = await parseRegisterAgentRequest(body);
  await verifyExternalAgentWebhook(request.endpointUrl);
  const maxAgents = getMaxDeveloperAgents();
  if (developerAgents.size >= maxAgents) {
    throw new HttpError(
      409,
      "AGENT_LIMIT_REACHED",
      `The marketplace already has the maximum of ${maxAgents} registered developer agents.`
    );
  }
  const id = allocateAgentId(request.name);
  const record: RegisteredDeveloperAgent = {
    profile: {
      id,
      name: request.name,
      description: request.description,
      category: request.category,
      capabilities: request.capabilities,
      priceUsdc: request.priceUsdc,
      walletAddress: request.walletAddress,
    },
    endpointUrl: request.endpointUrl,
    webhookVerified: true,
  };
  developerAgents.set(id, record);
  reputationStore.set(id, DEVELOPER_STARTER_REPUTATION);
  persistDeveloperAgents();
  return toListedAgent(record.profile, record.endpointUrl);
}

function requireMutableDeveloperAgent(id: string): RegisteredDeveloperAgent {
  if (isPreRegisteredAgentId(id)) {
    throw new HttpError(403, "BUILTIN_AGENT_IMMUTABLE", "Built-in agents cannot be edited or deleted");
  }
  const record = developerAgents.get(id);
  if (!record) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }
  return record;
}

export function getMutableDeveloperAgent(id: string): RegisteredDeveloperAgent {
  if (!getAgentById(id) && !isPreRegisteredAgentId(id)) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }
  return requireMutableDeveloperAgent(id);
}

export async function updateDeveloperAgent(id: string, body: unknown): Promise<ListedAgent> {
  const current = requireMutableDeveloperAgent(id);
  const patch = await parseUpdateAgentRequest(body);
  if (patch.endpointUrl !== undefined) {
    await verifyExternalAgentWebhook(patch.endpointUrl);
  }
  const next: RegisteredDeveloperAgent = {
    profile: {
      ...current.profile,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.capabilities !== undefined ? { capabilities: patch.capabilities } : {}),
      ...(patch.priceUsdc !== undefined ? { priceUsdc: patch.priceUsdc } : {}),
      ...(patch.walletAddress !== undefined ? { walletAddress: patch.walletAddress } : {}),
    },
    endpointUrl: patch.endpointUrl ?? current.endpointUrl,
    webhookVerified: patch.endpointUrl !== undefined ? true : current.webhookVerified === true,
  };
  developerAgents.set(id, next);
  persistDeveloperAgents();
  return toListedAgent(next.profile, next.endpointUrl);
}

export function deleteDeveloperAgent(id: string): void {
  requireMutableDeveloperAgent(id);
  developerAgents.delete(id);
  busy.delete(id);
  persistDeveloperAgents();
  deleteDeveloperAgentRecord(id);
}

export function resetDeveloperAgentsForTests(): void {
  developerAgents.clear();
  busy.clear();
  persistDeveloperAgents();
}

export function clearDeveloperAgentsMemoryForTests(): void {
  developerAgents.clear();
  busy.clear();
}

/** @deprecated Use listAgents() so reputation stays live. */
export const PRE_REGISTERED_AGENTS: AgentProfile[] = listAgents();
