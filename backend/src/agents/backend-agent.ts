import type { Deliverable } from "../../../shared/types";
import { writeTaskFile } from "../paths";
import { llmClient } from "../services/llm";
import { recordMessage } from "./messages";
import {
  SITE_FILES,
  asObject,
  assertJsSyntax,
  assertNoExternalNetworkDeps,
  invalidLlmOutput,
  requireNonEmptyString,
  requireTask,
  taskBrief,
} from "./site-validate";

export const BACKEND_AGENT_SYSTEM_PROMPT = `You are the AgentTrust Backend Agent.
Generate realistic, domain-specific data and client-side state logic for the client's actual website task.
Do not default to a shoe catalog unless the client asked for shoes.

Return JSON only with this shape:
{
  "data": { "title": "...", "items": [ { "id": "...", "name": "...", "...": "domain fields" } ] },
  "storeJs": "browser JavaScript that defines window.SiteStore helpers for this task"
}

Rules:
- data must be a JSON object with rich structured items or content that match the prompt (menu items, books, shoes, projects, rooms, and so on).
- Include at least 4 domain items when the task is a catalog, menu, gallery, listings, or portfolio.
- storeJs must be valid JavaScript with no external network calls.
- storeJs must attach helpers to window.SiteStore for whatever the task needs: cart, booking, form submission, filtering, or similar.
- If the task needs a cart or checkout, SiteStore must support add, quantity updates, remove, totals, and checkout validation.
- Do not invent a shoe store for unrelated tasks.`;

function assertRichData(data: unknown): Record<string, unknown> {
  const parsed = asObject(data, "data");
  const serialized = JSON.stringify(parsed);
  if (serialized.length < 40) {
    throw invalidLlmOutput("data.json content is too small to be a real domain dataset");
  }
  return parsed;
}

export async function runBackendAgent(taskId: string): Promise<Deliverable> {
  const task = requireTask(taskId);

  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "backend_agent",
    action: "execute_task",
    requirements: {
      description: task.description,
      acceptanceCriteria: task.acceptanceCriteria,
    },
    status: "running",
  });

  const raw = await llmClient.completeJson(
    BACKEND_AGENT_SYSTEM_PROMPT,
    JSON.stringify(
      {
        ...taskBrief(task),
        outputFiles: [SITE_FILES.data, SITE_FILES.store],
      },
      null,
      2
    )
  );

  const output = asObject(raw, "Backend Agent output");
  const data = assertRichData(output.data);
  const storeJs = requireNonEmptyString(output.storeJs, "storeJs");
  assertJsSyntax(storeJs, SITE_FILES.store);
  assertNoExternalNetworkDeps(storeJs, SITE_FILES.store);

  writeTaskFile(taskId, SITE_FILES.data, JSON.stringify(data, null, 2) + "\n");
  writeTaskFile(taskId, SITE_FILES.store, storeJs.trim() + "\n");

  const deliverable: Deliverable = {
    type: "api",
    location: `generated/${taskId}/${SITE_FILES.data}`,
    summary: "Backend Agent wrote domain data.json and client-side store.js for this task.",
    verified: false,
  };

  recordMessage({
    taskId,
    fromAgent: "backend_agent",
    toAgent: "orchestrator",
    action: "deliverable_ready",
    status: "completed",
    deliverable,
    summary: deliverable.summary,
    evidence: [`generated/${taskId}/${SITE_FILES.data}`, `generated/${taskId}/${SITE_FILES.store}`],
  });

  return deliverable;
}
