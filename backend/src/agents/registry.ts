import {
  AgentCategory,
  AgentProfile,
  AgentStatus,
  CHAIN_CONFIG,
  PRE_REGISTERED_AGENT_IDS,
  type PreRegisteredAgentId,
} from "../../../shared/types";
import { reputationStore } from "../store/reputation";

const agentWallet = CHAIN_CONFIG.demoWallets.agent;

const BASE_AGENTS: Omit<AgentProfile, "reputation" | "status">[] = [
  {
    id: "frontend_agent",
    name: "Frontend Agent",
    description: "Builds React storefront pages, product listings, cart, and checkout UI.",
    category: AgentCategory.Frontend,
    capabilities: ["react", "ui", "checkout"],
    priceUsdc: "2000000",
    walletAddress: agentWallet,
  },
  {
    id: "design_agent",
    name: "Design Agent",
    description: "Produces visual assets such as logos and product imagery for a storefront.",
    category: AgentCategory.Design,
    capabilities: ["logo", "branding", "product-images"],
    priceUsdc: "1000000",
    walletAddress: agentWallet,
  },
  {
    id: "backend_agent",
    name: "Backend Agent",
    description: "Implements catalog, cart, and checkout APIs for the demo store.",
    category: AgentCategory.Backend,
    capabilities: ["api", "catalog", "checkout"],
    priceUsdc: "2000000",
    walletAddress: agentWallet,
  },
  {
    id: "testing_agent",
    name: "Testing Agent",
    description: "Checks that the delivered store actually runs and matches acceptance criteria.",
    category: AgentCategory.Testing,
    capabilities: ["verification", "preview", "acceptance-criteria"],
    priceUsdc: "1000000",
    walletAddress: agentWallet,
  },
];

const busy = new Set<string>();

export function isPreRegisteredAgentId(id: string): id is PreRegisteredAgentId {
  return (PRE_REGISTERED_AGENT_IDS as readonly string[]).includes(id);
}

export function getAgentById(id: string): AgentProfile | undefined {
  return listAgents().find((agent) => agent.id === id);
}

export function listAgents(): AgentProfile[] {
  return BASE_AGENTS.map((agent) => ({
    ...agent,
    reputation: reputationStore.get(agent.id),
    status: busy.has(agent.id) ? AgentStatus.Busy : AgentStatus.Idle,
  }));
}

export function setAgentBusy(agentId: string, isBusy: boolean): void {
  if (isBusy) busy.add(agentId);
  else busy.delete(agentId);
}

export function quoteAgents(agentIds: string[]): string {
  let total = 0n;
  for (const id of agentIds) {
    const agent = BASE_AGENTS.find((item) => item.id === id);
    if (!agent) {
      throw new Error(`Unknown agent ${id}`);
    }
    total += BigInt(agent.priceUsdc);
  }
  return total.toString();
}

/** @deprecated Use listAgents() so reputation stays live. */
export const PRE_REGISTERED_AGENTS: AgentProfile[] = listAgents();
