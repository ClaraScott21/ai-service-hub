import { randomUUID } from "crypto";
import {
  SubtaskStatus,
  TaskStatus,
  type PlanTaskRequest,
  type Subtask,
  type TaskRecord,
} from "../../../shared/types";
import { taskIncludesWebsiteAgents } from "../agents/deliverable-files";
import {
  getAgentById,
  listAgents,
  listDeveloperAgents,
  quoteAgents,
} from "../agents/registry";
import { HttpError } from "../errors";
import { hashAcceptanceCriteria } from "../hash";
import { llmClient } from "../services/llm";
import { parseDeliveryMinutes } from "../services/delivery";
import { flushPersistence } from "../persist";
import { taskStore } from "../store/memory";
import { requireAddress, requireBoundedString, requireString, requireUsdcAmount } from "../validation";

interface LlmSubtask {
  assignedAgent?: unknown;
  description?: unknown;
}

interface LlmPlan {
  subtasks?: unknown;
  selectedAgents?: unknown;
  acceptanceCriteria?: unknown;
  summary?: unknown;
}

/** Maximum number of Orchestrator-added acceptance criteria kept after planning. */
export const MAX_AI_ACCEPTANCE_CRITERIA = 4;

export const ORCHESTRATOR_SYSTEM_PROMPT = `You are the AgentTrust Orchestrator.
Decompose the client's task into specialist subtasks.
You may assign work only to these pre-registered agents:
- frontend_agent: interactive website UI for the client's actual task
- design_agent: custom logo, brand identity, and styling assets
- backend_agent: domain-specific data and client-side state logic
- testing_agent: verify generated website files exist, parse cleanly, and match the acceptance criteria. testing_agent is only for website tasks.

Return JSON only with this shape:
{
  "summary": "short plan summary",
  "selectedAgents": ["frontend_agent", "design_agent", "backend_agent", "testing_agent"],
  "subtasks": [
    { "assignedAgent": "backend_agent", "description": "..." }
  ],
  "acceptanceCriteria": "numbered additional acceptance criteria, or an empty string"
}

Rules:
- selectedAgents and assignedAgent values must be from the four ids above.
- For a website task, include frontend, design, backend, and testing.
- testing_agent is only for website tasks, when frontend_agent, design_agent, or backend_agent is assigned.
- design_agent may be subcontracted later by frontend_agent; still include design work in the plan.
- Keep the client's original acceptance criteria intact. Do not rewrite, drop, paraphrase, or repeat them.
- acceptanceCriteria must contain only the extra criteria you add, numbered. Use an empty string if the client's list is already complete.
- Append at most ${MAX_AI_ACCEPTANCE_CRITERIA} additional acceptance criteria. Prefer 2 to ${MAX_AI_ACCEPTANCE_CRITERIA} crisp items, and only when they add a check the client did not already list.
- Every additional criterion MUST be concrete, specific, and objectively verifiable as pass/fail by an automated check or a Kleros dispute juror. Specify observable behavior, elements, counts, or state transitions.
- Good examples: "Cart updates item quantity and subtotal immediately when adding/removing a product"; "Submitting the checkout form displays an order confirmation summary".
- Never use vague or subjective phrases such as "looks good", "user-friendly", "high quality", "responsive and modern", or "works well".
- Do not invent agents, prices, or transaction hashes.`;

export function getOrchestratorSystemPrompt(): string {
  const extras = listDeveloperAgents();
  if (extras.length === 0) return ORCHESTRATOR_SYSTEM_PROMPT;

  const catalog = extras
    .map((agent) => {
      const profile = agent.profile;
      return `- ${profile.id}: ${profile.name} (${profile.category}) — ${profile.description} Capabilities: ${profile.capabilities.join(", ")}. Price ${profile.priceUsdc} USDC base units.`;
    })
    .join("\n");

  return `You are the AgentTrust Orchestrator.
Decompose the client's task into specialist subtasks.
You may assign work to these pre-registered agents:
- frontend_agent: interactive website UI for the client's actual task
- design_agent: custom logo, brand identity, and styling assets
- backend_agent: domain-specific data and client-side state logic
- testing_agent: verify generated website files exist, parse cleanly, and match the acceptance criteria. testing_agent is only for website tasks.

You may also assign work to these registered developer agents when their capabilities match the task:
${catalog}

Return JSON only with this shape:
{
  "summary": "short plan summary",
  "selectedAgents": ["matching_agent_id"],
  "subtasks": [
    { "assignedAgent": "matching_agent_id", "description": "..." }
  ],
  "acceptanceCriteria": "numbered additional acceptance criteria, or an empty string"
}

Rules:
- selectedAgents and assignedAgent values must be ids from the catalog above.
- testing_agent is only for website tasks, when frontend_agent, design_agent, or backend_agent is assigned. Do not assign testing_agent to non-website tasks handled solely by external developer agents, including writing, marketing/SEO, research, data, or security tasks.
- For a website task, include frontend, design, backend, and testing unless a registered developer agent is a better match for that specialty.
- For a non-website task that matches a registered developer agent (for example writing, marketing/SEO, research, data, security, or other specialist work that does not ask for a website), assign only the matching developer agent(s). Do not add testing_agent, frontend_agent, design_agent, or backend_agent unless the client actually asked for a website, UI, branding assets, or site data/logic.
- design_agent may be subcontracted later by frontend_agent; still include design work in the plan when the task is a website.
- Keep the client's original acceptance criteria intact. Do not rewrite, drop, paraphrase, or repeat them.
- acceptanceCriteria must contain only the extra criteria you add, numbered. Use an empty string if the client's list is already complete.
- Append at most ${MAX_AI_ACCEPTANCE_CRITERIA} additional acceptance criteria. Prefer 2 to ${MAX_AI_ACCEPTANCE_CRITERIA} crisp items, and only when they add a check the client did not already list.
- Every additional criterion MUST be concrete, specific, and objectively verifiable as pass/fail by an automated check or a Kleros dispute juror. Specify observable behavior, elements, counts, or state transitions.
- Good examples: "Cart updates item quantity and subtotal immediately when adding/removing a product"; "Submitting the checkout form displays an order confirmation summary".
- Never use vague or subjective phrases such as "looks good", "user-friendly", "high quality", "responsive and modern", or "works well".
- Do not invent agents, prices, or transaction hashes.`;
}

function isAssignableAgentId(id: string): boolean {
  return Boolean(getAgentById(id));
}

const VAGUE_CRITERION_PATTERNS = [
  /\blooks good\b/i,
  /\blooks nice\b/i,
  /\buser[- ]friendly\b/i,
  /\bhigh[- ]quality\b/i,
  /\bresponsive and modern\b/i,
  /\bworks well\b/i,
  /\beasy to use\b/i,
  /\baesthetically pleasing\b/i,
  /\bgood (?:ux|ui|design|experience)\b/i,
  /\bintuitive\b/i,
  /\bseamless\b/i,
  /\bbeautiful\b/i,
  /\bpolished\b/i,
  /\bprofessional(?:[- ]looking)?\b/i,
  /\bmodern and responsive\b/i,
  /\bmodern design\b/i,
];

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

function criterionKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function splitAcceptanceCriteria(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const items: string[] = [];
  for (const line of normalized.split(/\n+/)) {
    const parts = line
      .split(/(?=\s*\d+[.)]\s+)/)
      .map((part) => part.trim())
      .filter(Boolean);
    for (const part of parts) {
      const cleaned = part.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim();
      if (cleaned) items.push(cleaned);
    }
  }
  return items;
}

function generatedCriteriaText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

export function isVagueAcceptanceCriterion(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 12) return true;
  return VAGUE_CRITERION_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function mergeAcceptanceCriteria(clientCriteria: string, generated: unknown): string {
  const client = clientCriteria.trim();
  const generatedText = generatedCriteriaText(generated);
  if (!generatedText || generatedText === client) return client;

  const clientKeys = new Set(
    [client, ...splitAcceptanceCriteria(client)].map(criterionKey).filter(Boolean)
  );
  const extras: string[] = [];
  const seen = new Set<string>();

  for (const item of splitAcceptanceCriteria(generatedText)) {
    const key = criterionKey(item);
    if (!key || clientKeys.has(key) || seen.has(key) || isVagueAcceptanceCriterion(item)) {
      continue;
    }
    extras.push(item);
    seen.add(key);
    if (extras.length >= MAX_AI_ACCEPTANCE_CRITERIA) break;
  }

  if (extras.length === 0) return client;
  const numbered = extras.map((item, index) => `${index + 1}. ${item}`).join("\n");
  return `${client}\n\n${numbered}`;
}

export function parsePlanRequest(body: unknown): Omit<PlanTaskRequest, "signature" | "timestamp"> {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_REQUEST", "JSON body is required");
  }
  const input = body as Record<string, unknown>;
  return {
    clientWallet: requireAddress(input.clientWallet, "clientWallet"),
    description: requireBoundedString(input.description, "description", 2000),
    budgetUsdc: requireUsdcAmount(input.budgetUsdc, "budgetUsdc"),
    acceptanceCriteria: requireBoundedString(input.acceptanceCriteria, "acceptanceCriteria", 4000),
    deliveryMinutes: parseDeliveryMinutes(input.deliveryMinutes),
  };
}

function normalizePlan(
  raw: unknown,
  request: Omit<PlanTaskRequest, "signature" | "timestamp">
): {
  selectedAgents: string[];
  subtasks: Array<{ assignedAgent: string; description: string }>;
  acceptanceCriteria: string;
} {
  if (!raw || typeof raw !== "object") {
    throw new HttpError(502, "LLM_INVALID_PLAN", "Orchestrator LLM returned an invalid plan");
  }
  const plan = raw as LlmPlan;
  const llmAgents = unique(asStringArray(plan.selectedAgents).filter(isAssignableAgentId));
  const rawSubtasks = Array.isArray(plan.subtasks) ? (plan.subtasks as LlmSubtask[]) : [];

  let subtasks = rawSubtasks
    .map((item) => ({
      assignedAgent: typeof item.assignedAgent === "string" ? item.assignedAgent : "",
      description: typeof item.description === "string" ? item.description.trim() : "",
    }))
    .filter((item) => isAssignableAgentId(item.assignedAgent) && item.description.length > 0);

  if (subtasks.length === 0) {
    throw new HttpError(
      502,
      "LLM_INVALID_PLAN",
      "Orchestrator LLM did not return valid subtasks for the available agents"
    );
  }

  let selectedAgents = unique([
    ...llmAgents,
    ...subtasks.map((item) => item.assignedAgent),
  ]);

  const websiteTask = taskIncludesWebsiteAgents(selectedAgents);
  if (websiteTask) {
    if (selectedAgents.includes("frontend_agent") && !selectedAgents.includes("design_agent")) {
      selectedAgents.push("design_agent");
    }
    if (!selectedAgents.includes("testing_agent")) {
      selectedAgents.push("testing_agent");
    }
  } else {
    selectedAgents = selectedAgents.filter((id) => id !== "testing_agent");
    subtasks = subtasks.filter((item) => item.assignedAgent !== "testing_agent");
  }

  if (subtasks.length === 0) {
    throw new HttpError(
      502,
      "LLM_INVALID_PLAN",
      "Orchestrator LLM did not return valid subtasks for the available agents"
    );
  }

  if (selectedAgents.length === 0) {
    throw new HttpError(502, "LLM_INVALID_PLAN", "Orchestrator LLM selected no valid agents");
  }

  for (const id of selectedAgents) {
    if (!getAgentById(id)) {
      throw new HttpError(502, "LLM_INVALID_PLAN", `Unknown agent ${id}`);
    }
  }

  const acceptanceCriteria = mergeAcceptanceCriteria(
    request.acceptanceCriteria,
    plan.acceptanceCriteria
  );

  return { selectedAgents, subtasks, acceptanceCriteria };
}

export async function planTask(
  request: Omit<PlanTaskRequest, "signature" | "timestamp">
): Promise<TaskRecord> {
  const catalog = listAgents().map((agent) => ({
    id: agent.id,
    name: agent.name,
    category: agent.category,
    capabilities: agent.capabilities,
    priceUsdc: agent.priceUsdc,
    reputation: agent.reputation,
  }));

  const userPrompt = JSON.stringify(
    {
      description: request.description,
      budgetUsdc: request.budgetUsdc,
      clientAcceptanceCriteria: request.acceptanceCriteria,
      agents: catalog.map((agent) => agent.id),
      catalog,
      acceptanceCriteriaRules: {
        keepClientCriteriaIntact: true,
        additionalCriteriaOnly: true,
        maxAdditionalCriteria: MAX_AI_ACCEPTANCE_CRITERIA,
        mustBeObjectivelyVerifiable: true,
      },
    },
    null,
    2
  );

  const raw = await llmClient.completeJson(getOrchestratorSystemPrompt(), userPrompt);
  const normalized = normalizePlan(raw, request);
  const quotedPriceUsdc = quoteAgents(normalized.selectedAgents);

  if (BigInt(quotedPriceUsdc) > BigInt(request.budgetUsdc)) {
    throw new HttpError(
      400,
      "BUDGET_TOO_LOW",
      `Quoted price ${quotedPriceUsdc} exceeds budget ${request.budgetUsdc}`,
      { quotedPriceUsdc, budgetUsdc: request.budgetUsdc, selectedAgents: normalized.selectedAgents }
    );
  }

  const now = new Date().toISOString();
  const taskId = `task_${randomUUID()}`;
  const subtasks: Subtask[] = normalized.subtasks.map((item, index) => {
    const agent = getAgentById(item.assignedAgent)!;
    return {
      id: `${taskId}_sub_${index + 1}`,
      taskId,
      assignedAgent: item.assignedAgent,
      description: item.description,
      priceUsdc: agent.priceUsdc,
      status: SubtaskStatus.Assigned,
      hiredByAgentId: item.assignedAgent === "design_agent" ? "frontend_agent" : undefined,
    };
  });

  const task: TaskRecord = {
    id: taskId,
    clientWallet: request.clientWallet,
    description: request.description,
    budgetUsdc: request.budgetUsdc,
    quotedPriceUsdc,
    status: TaskStatus.AwaitingFunding,
    selectedAgents: normalized.selectedAgents,
    subtasks,
    deliverables: [],
    acceptanceCriteria: normalized.acceptanceCriteria,
    acceptanceCriteriaHash: hashAcceptanceCriteria(normalized.acceptanceCriteria),
    deliveryMinutes: request.deliveryMinutes,
    createdAt: now,
    updatedAt: now,
  };

  const saved = taskStore.set(task);
  await flushPersistence();
  return saved;
}
