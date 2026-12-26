import fs from "fs";
import path from "path";
import { PRE_REGISTERED_AGENT_IDS, type PreRegisteredAgentId } from "../../../shared/types";
import { DATA_ROOT } from "../config";
import { persistReputationSnapshot } from "../persist";

const REPUTATION_FILE = path.join(DATA_ROOT, "reputation.json");
const DEVELOPER_STARTER_REPUTATION = 70;

type ReputationMap = Record<string, number>;

function defaultScores(): ReputationMap {
  return {
    frontend_agent: 0,
    design_agent: 0,
    backend_agent: 0,
    testing_agent: 0,
  };
}

function clamp(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function isPreRegistered(agentId: string): agentId is PreRegisteredAgentId {
  return (PRE_REGISTERED_AGENT_IDS as readonly string[]).includes(agentId);
}

function load(): ReputationMap {
  try {
    if (!fs.existsSync(REPUTATION_FILE)) return defaultScores();
    const parsed = JSON.parse(fs.readFileSync(REPUTATION_FILE, "utf8")) as Record<string, unknown>;
    const scores = defaultScores();
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value === "number") scores[id] = clamp(value);
    }
    for (const id of PRE_REGISTERED_AGENT_IDS) {
      if (typeof scores[id] !== "number") scores[id] = 0;
    }
    return scores;
  } catch {
    return defaultScores();
  }
}

let scores = load();

function persist(): void {
  try {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
    fs.writeFileSync(REPUTATION_FILE, JSON.stringify(scores, null, 2));
  } catch {
    // Keep the in-memory scores if the host filesystem cannot persist them.
  }
  persistReputationSnapshot(scores);
}

export const reputationStore = {
  get(agentId: string): number {
    if (typeof scores[agentId] === "number") return scores[agentId];
    if (isPreRegistered(agentId)) return 0;
    return DEVELOPER_STARTER_REPUTATION;
  },
  snapshot(): ReputationMap {
    return { ...scores };
  },
  set(agentId: string, score: number): void {
    scores[agentId] = clamp(score);
    persist();
  },
  adjust(agentIds: string[], delta: number): void {
    for (const id of agentIds) {
      const current = this.get(id);
      scores[id] = clamp(current + delta);
    }
    persist();
  },
  replaceAll(next: Partial<ReputationMap>): void {
    const preservedDeveloper: ReputationMap = {};
    for (const [id, score] of Object.entries(scores)) {
      if (!isPreRegistered(id) && typeof score === "number") {
        preservedDeveloper[id] = score;
      }
    }
    scores = defaultScores();
    for (const [id, value] of Object.entries(next)) {
      if (typeof value === "number") scores[id] = clamp(value);
    }
    for (const [id, score] of Object.entries(preservedDeveloper)) {
      if (typeof scores[id] !== "number") scores[id] = score;
    }
  },
  resetForTests(): void {
    scores = defaultScores();
  },
};

export { DEVELOPER_STARTER_REPUTATION };
