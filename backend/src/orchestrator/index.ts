import { randomUUID } from "crypto";
import {
  PRE_REGISTERED_AGENT_IDS,
  SubtaskStatus,
  TaskStatus,
  type PlanTaskRequest,
  type Subtask,
  type TaskRecord,
} from "../../../shared/types";
import { getAgentById, isPreRegisteredAgentId, quoteAgents } from "../agents/registry";
import { HttpError } from "../errors";
import { hashAcceptanceCriteria } from "../hash";
import { llmClient } from "../services/llm";
import { taskStore } from "../store/memory";
import { requireAddress, requireString, requireUsdcAmount } from "../validation";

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

const SYSTEM_PROMPT = `You are the AgentTrust Orchestrator.
Decompose the client's task into specialist subtasks.
You may assign work only to these pre-registered agents:
- frontend_agent: storefront UI, product listings, cart, checkout pages
- design_agent: logo, brand, styling assets
- backend_agent: catalog, cart, and checkout data/logic
- testing_agent: verify files exist and cart/checkout actually work

Return JSON only with this shape:
{
  "summary": "short plan summary",
  "selectedAgents": ["frontend_agent", "design_agent", "backend_agent", "testing_agent"],
  "subtasks": [
    { "assignedAgent": "backend_agent", "description": "..." }
  ],
  "acceptanceCriteria": "numbered, checkable acceptance criteria"
}

Rules:
- selectedAgents and assignedAgent values must be from the four ids above.
- For a shoe-store website, include frontend, design, backend, and testing.
- design_agent may be subcontracted later by frontend_agent; still include design work in the plan.
- acceptanceCriteria must be concrete and verifiable.
- Do not invent agents, prices, or transaction hashes.`;

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

export function parsePlanRequest(body: unknown): PlanTaskRequest {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_REQUEST", "JSON body is required");
  }
  const input = body as Record<string, unknown>;
  return {
    clientWallet: requireAddress(input.clientWallet, "clientWallet"),
    description: requireString(input.description, "description"),
    budgetUsdc: requireUsdcAmount(input.budgetUsdc, "budgetUsdc"),
    acceptanceCriteria: requireString(input.acceptanceCriteria, "acceptanceCriteria"),
  };
}

function normalizePlan(raw: unknown, request: PlanTaskRequest): {
  selectedAgents: string[];
  subtasks: Array<{ assignedAgent: string; description: string }>;
  acceptanceCriteria: string;
} {
  if (!raw || typeof raw !== "object") {
    throw new HttpError(502, "LLM_INVALID_PLAN", "Orchestrator LLM returned an invalid plan");
  }
  const plan = raw as LlmPlan;
  const llmAgents = unique(asStringArray(plan.selectedAgents).filter(isPreRegisteredAgentId));
  const rawSubtasks = Array.isArray(plan.subtasks) ? (plan.subtasks as LlmSubtask[]) : [];

  const subtasks = rawSubtasks
    .map((item) => ({
      assignedAgent: typeof item.assignedAgent === "string" ? item.assignedAgent : "",
      description: typeof item.description === "string" ? item.description.trim() : "",
    }))
    .filter((item) => isPreRegisteredAgentId(item.assignedAgent) && item.description.length > 0);

  if (subtasks.length === 0) {
    throw new HttpError(
      502,
      "LLM_INVALID_PLAN",
      "Orchestrator LLM did not return valid subtasks for the pre-registered agents"
    );
  }

  const selectedAgents = unique([
    ...llmAgents,
    ...subtasks.map((item) => item.assignedAgent),
  ]);

  if (selectedAgents.includes("frontend_agent") && !selectedAgents.includes("design_agent")) {
    selectedAgents.push("design_agent");
  }
  if (!selectedAgents.includes("testing_agent")) {
    selectedAgents.push("testing_agent");
  }

  if (selectedAgents.length === 0) {
    throw new HttpError(502, "LLM_INVALID_PLAN", "Orchestrator LLM selected no valid agents");
  }

  for (const id of selectedAgents) {
    if (!getAgentById(id)) {
      throw new HttpError(502, "LLM_INVALID_PLAN", `Unknown agent ${id}`);
    }
  }

  const generated =
    typeof plan.acceptanceCriteria === "string" ? plan.acceptanceCriteria.trim() : "";
  const acceptanceCriteria = [
    request.acceptanceCriteria,
    generated && generated !== request.acceptanceCriteria ? generated : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return { selectedAgents, subtasks, acceptanceCriteria };
}

export async function planTask(request: PlanTaskRequest): Promise<TaskRecord> {
  const userPrompt = JSON.stringify(
    {
      description: request.description,
      budgetUsdc: request.budgetUsdc,
      clientAcceptanceCriteria: request.acceptanceCriteria,
      agents: PRE_REGISTERED_AGENT_IDS,
    },
    null,
    2
  );

  const raw = await llmClient.completeJson(SYSTEM_PROMPT, userPrompt);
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
    createdAt: now,
    updatedAt: now,
  };

  return taskStore.set(task);
}
