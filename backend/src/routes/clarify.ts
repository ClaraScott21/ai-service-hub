import { Router } from "express";
import { asyncHandler, HttpError } from "../errors";
import { clarifyRateLimit } from "../middleware/planRateLimit";
import { llmClient } from "../services/llm";

export const MAX_CLARIFY_QUESTIONS = 3;
export const MAX_CLARIFY_OPTIONS = 4;
const MIN_CLARIFY_OPTIONS = 2;
const MAX_DESCRIPTION_CHARS = 4000;
const MAX_CRITERIA_CHARS = 8000;
const MAX_ID_CHARS = 64;
const MAX_QUESTION_CHARS = 240;
const MAX_OPTION_TITLE_CHARS = 80;
const MAX_OPTION_DESCRIPTION_CHARS = 200;
const MAX_REASON_CHARS = 240;

export interface ClarifyOption {
  title: string;
  description: string;
}

export interface ClarifyQuestion {
  id: string;
  question: string;
  multiSelect: boolean;
  options: ClarifyOption[];
}

export interface ClarifyResponse {
  needsClarification: boolean;
  reason: string;
  questions: ClarifyQuestion[];
}

export const CLARIFY_SYSTEM_PROMPT = `You help a client clarify a software task before AI agents plan the work.
Return JSON only. No markdown, no commentary.

Shape:
{
  "needsClarification": true,
  "reason": "short plain-English reason",
  "questions": [
    {
      "id": "short-id",
      "question": "plain-English question",
      "multiSelect": true,
      "options": [
        { "title": "short option", "description": "one everyday sentence" }
      ]
    }
  ]
}

Rule 1 — clear prompt means NO questions:
If the description plus acceptance criteria already say what to build, the main features or sections, and clear testable behavior, return:
{ "needsClarification": false, "reason": "Prompt is already clear and testable.", "questions": [] }
Example of a clear prompt: "Build me an online shoe store with product listings, a shopping cart, and checkout" together with concrete acceptance criteria such as "The store lists shoes with prices" and "I can add a shoe to the cart and check out".

Rule 2 — unclear prompt means 2 or 3 hyper-relevant questions:
Only when important details are genuinely missing or vague, return needsClarification true and 2 to 3 questions.
Vague examples: "Make a gym website", "Build a coffee shop app", "Create a study planner", "Make me a nice shoe store".

Question rules:
- Every question MUST be 100% specific to the exact domain and topic of the client's description. Never return generic boilerplate such as "How should it look?" or "What is not included?".
- For a gym website, ask about things like membership tiers, class schedule or booking, and trainer profiles.
- For a study planner, ask about things like Pomodoro, calendar, flashcards, and subjects.
- For a shoe store, ask about things like catalog size or filters, cart, checkout, and wishlist.
- Each question has 3 or 4 concrete options.
- Use everyday plain English. No jargon.
- multiSelect is true when several options can apply, false when the client should pick one.
- Do not ask about budget, wallets, payments to agents, or dispute courts.`;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function clip(text: string, max: number): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  return trimmed.length > max ? trimmed.slice(0, max).trim() : trimmed;
}

function optionalString(value: unknown, field: string, maxChars: number): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new HttpError(400, "INVALID_REQUEST", `${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxChars) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} is too long`);
  }
  return trimmed;
}

export function parseClarifyRequest(body: unknown): {
  description: string;
  acceptanceCriteria: string;
} {
  const record = asRecord(body);
  if (!record) {
    throw new HttpError(400, "INVALID_REQUEST", "Request body must be a JSON object");
  }
  if (typeof record.description !== "string" || record.description.trim().length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", "description is required");
  }
  const description = record.description.trim();
  if (description.length > MAX_DESCRIPTION_CHARS) {
    throw new HttpError(400, "INVALID_REQUEST", "description is too long");
  }
  return {
    description,
    acceptanceCriteria: optionalString(
      record.acceptanceCriteria,
      "acceptanceCriteria",
      MAX_CRITERIA_CHARS
    ),
  };
}

function sanitizeOption(value: unknown): ClarifyOption | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.title !== "string" || typeof record.description !== "string") return null;
  const title = clip(record.title, MAX_OPTION_TITLE_CHARS);
  const description = clip(record.description, MAX_OPTION_DESCRIPTION_CHARS);
  if (!title || !description) return null;
  return { title, description };
}

function sanitizeQuestion(value: unknown, index: number, usedIds: Set<string>): ClarifyQuestion | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.question !== "string") return null;
  const question = clip(record.question, MAX_QUESTION_CHARS);
  if (!question) return null;
  if (!Array.isArray(record.options)) return null;

  const options: ClarifyOption[] = [];
  const seenTitles = new Set<string>();
  for (const rawOption of record.options) {
    const option = sanitizeOption(rawOption);
    if (!option) continue;
    const key = option.title.toLowerCase();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    options.push(option);
    if (options.length >= MAX_CLARIFY_OPTIONS) break;
  }
  if (options.length < MIN_CLARIFY_OPTIONS) return null;

  let id =
    typeof record.id === "string" && record.id.trim()
      ? clip(record.id, MAX_ID_CHARS).replace(/[^a-zA-Z0-9_-]/g, "-")
      : `q${index + 1}`;
  if (!id) id = `q${index + 1}`;
  if (usedIds.has(id)) id = `${id}-${index + 1}`;
  usedIds.add(id);

  return {
    id,
    question,
    multiSelect: record.multiSelect === true,
    options,
  };
}

export function sanitizeClarifyResponse(raw: unknown): ClarifyResponse {
  const record = asRecord(raw);
  if (!record) {
    throw new HttpError(502, "LLM_INVALID_JSON", "LLM clarify response was not a JSON object");
  }

  const reason =
    typeof record.reason === "string" && record.reason.trim()
      ? clip(record.reason, MAX_REASON_CHARS)
      : "";

  const rawQuestions = Array.isArray(record.questions) ? record.questions : [];
  const usedIds = new Set<string>();
  const questions: ClarifyQuestion[] = [];
  for (let index = 0; index < rawQuestions.length; index += 1) {
    const question = sanitizeQuestion(rawQuestions[index], index, usedIds);
    if (!question) continue;
    questions.push(question);
    if (questions.length >= MAX_CLARIFY_QUESTIONS) break;
  }

  const explicitlyClear = record.needsClarification === false;
  if (explicitlyClear || questions.length === 0) {
    if (record.needsClarification === true && questions.length === 0) {
      throw new HttpError(
        502,
        "LLM_INVALID_JSON",
        "LLM asked for clarification but returned no usable questions"
      );
    }
    return {
      needsClarification: false,
      reason: reason || "Prompt is already clear and testable.",
      questions: [],
    };
  }

  return {
    needsClarification: true,
    reason: reason || "A few task details are still unclear.",
    questions,
  };
}

export function buildClarifyUserPrompt(description: string, acceptanceCriteria: string): string {
  return [
    "Client task description:",
    description,
    "",
    "Acceptance criteria:",
    acceptanceCriteria || "(none provided)",
    "",
    "Decide whether this prompt is already clear and testable. If it is, return no questions. If important details are missing, return 2 or 3 multiple-choice questions that are specific to this exact task.",
  ].join("\n");
}

export async function clarifyTask(input: {
  description: string;
  acceptanceCriteria: string;
}): Promise<ClarifyResponse> {
  const raw = await llmClient.completeJson(
    CLARIFY_SYSTEM_PROMPT,
    buildClarifyUserPrompt(input.description, input.acceptanceCriteria)
  );
  return sanitizeClarifyResponse(raw);
}

export const clarifyRouter = Router();

clarifyRouter.post(
  "/tasks/clarify",
  clarifyRateLimit,
  asyncHandler(async (req, res) => {
    const request = parseClarifyRequest(req.body);
    const result = await clarifyTask(request);
    res.json(result);
  })
);
