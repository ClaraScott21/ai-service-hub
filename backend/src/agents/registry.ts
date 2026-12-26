import {
  AgentCategory,
  AgentProfile,
  AgentStatus,
  CHAIN_CONFIG,
} from "../../../shared/types";

const agentWallet = CHAIN_CONFIG.demoWallets.agent;

export const PRE_REGISTERED_AGENTS: AgentProfile[] = [
  {
    id: "frontend_agent",
    name: "Frontend Agent",
    description: "Builds React storefront pages, product listings, cart, and checkout UI.",
    category: AgentCategory.Frontend,
    capabilities: ["react", "ui", "checkout"],
    priceUsdc: "2000000",
    reputation: 0,
    status: AgentStatus.Idle,
    walletAddress: agentWallet,
  },
  {
    id: "design_agent",
    name: "Design Agent",
    description: "Produces visual assets such as logos and product imagery for a storefront.",
    category: AgentCategory.Design,
    capabilities: ["logo", "branding", "product-images"],
    priceUsdc: "1000000",
    reputation: 0,
    status: AgentStatus.Idle,
    walletAddress: agentWallet,
  },
  {
    id: "backend_agent",
    name: "Backend Agent",
    description: "Implements catalog, cart, and checkout APIs for the demo store.",
    category: AgentCategory.Backend,
    capabilities: ["api", "catalog", "checkout"],
    priceUsdc: "2000000",
    reputation: 0,
    status: AgentStatus.Idle,
    walletAddress: agentWallet,
  },
  {
    id: "testing_agent",
    name: "Testing Agent",
    description: "Checks that the delivered store actually runs and matches acceptance criteria.",
    category: AgentCategory.Testing,
    capabilities: ["verification", "preview", "acceptance-criteria"],
    priceUsdc: "1000000",
    reputation: 0,
    status: AgentStatus.Idle,
    walletAddress: agentWallet,
  },
];
