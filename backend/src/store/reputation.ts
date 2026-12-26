import fs from "fs";
import path from "path";
import { PRE_REGISTERED_AGENT_IDS, type PreRegisteredAgentId } from "../../../shared/types";
import { DATA_ROOT } from "../config";
import { persistReputationSnapshot } from "../persist";

const REPUTATION_FILE = path.join(DATA_ROOT, "reputation.json");

type ReputationMap = Record<PreRegisteredAgentId, number>;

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

function load(): ReputationMap {
  try {
    if (!fs.existsSync(REPUTATION_FILE)) return defaultScores();
    const parsed = JSON.parse(fs.readFileSync(REPUTATION_FILE, "utf8")) as Partial<ReputationMap>;
    const scores = defaultScores();
    for (const id of PRE_REGISTERED_AGENT_IDS) {
      if (typeof parsed[id] === "number") scores[id] = clamp(parsed[id]!);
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
    if ((PRE_REGISTERED_AGENT_IDS as readonly string[]).includes(agentId)) {
      return scores[agentId as PreRegisteredAgentId];
    }
    return 0;
  },
  snapshot(): ReputationMap {
    return { ...scores };
  },
  adjust(agentIds: string[], delta: number): void {
    for (const id of agentIds) {
      if ((PRE_REGISTERED_AGENT_IDS as readonly string[]).includes(id)) {
        const key = id as PreRegisteredAgentId;
        scores[key] = clamp(scores[key] + delta);
      }
    }
    persist();
  },
  replaceAll(next: Partial<ReputationMap>): void {
    scores = defaultScores();
    for (const id of PRE_REGISTERED_AGENT_IDS) {
      if (typeof next[id] === "number") scores[id] = clamp(next[id]!);
    }
  },
  resetForTests(): void {
    scores = defaultScores();
  },
};
