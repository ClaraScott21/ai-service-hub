import path from "path";
import vm from "node:vm";
import { HttpError } from "../errors";
import { splitAcceptanceCriteria } from "../orchestrator";
import { llmClient } from "../services/llm";
import { writeTaskFile } from "../paths";
import {
  fileIsNonEmptyText,
  listDeliverableFiles,
  readTaskFileIfPresent,
} from "./deliverable-files";
import { requireTask } from "./site-validate";
import type { CriterionResult, VerificationCheck, VerificationReport } from "./testing";

export const TESTING_AGENT_VERIFY_SYSTEM_PROMPT = `You are the AgentTrust Testing Agent.
Verify whether the delivered files satisfy each acceptance criterion.

Return JSON only with this shape:
{
  "criteria": [
    { "criterion": "exact criterion text", "ok": true, "detail": "concrete evidence from the files" }
  ]
}

Rules:
- Judge only the actual file contents provided in the user message.
- Evaluate every criterion independently and keep the criterion text unchanged.
- Set ok to true only when the files clearly satisfy that criterion.
- detail must cite observable evidence from the delivered files.
- Do not invent files, content, or a passing result.`;

const STOP_WORDS = new Set([
  "the",
  "and",
  "with",
  "that",
  "this",
  "from",
  "when",
  "each",
  "must",
  "have",
  "show",
  "shows",
  "page",
  "site",
  "website",
  "working",
  "using",
  "into",
  "your",
  "their",
  "them",
  "then",
  "than",
  "will",
  "able",
  "user",
  "users",
  "file",
  "files",
  "output",
  "deliver",
  "delivered",
  "include",
  "includes",
  "including",
]);

const MAX_FILE_CHARS_FOR_LLM = 16_000;
const MAX_TOTAL_CHARS_FOR_LLM = 64_000;

function check(name: string, ok: boolean, detail: string): VerificationCheck {
  return { name, ok, detail };
}

function distinctiveTerms(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .split(/\s+/)
        .filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
    ),
  ];
}

function jsSyntaxError(source: string, filename: string): string | null {
  try {
    new vm.Script(source, { filename });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function fallbackCriteria(
  criteria: string[],
  corpus: string,
  structuralPassed: boolean
): CriterionResult[] {
  const lowerCorpus = corpus.toLowerCase();
  return criteria.map((criterion) => {
    const reasons: string[] = [];
    let ok = structuralPassed;
    if (!structuralPassed) reasons.push("one or more deliverable file or syntax checks failed");

    const terms = distinctiveTerms(criterion);
    const missing = terms.filter((term) => !lowerCorpus.includes(term));
    if (terms.length > 0 && missing.length === terms.length) {
      ok = false;
      reasons.push(`none of the criterion terms appear in the delivered files: ${terms.join(", ")}`);
    } else if (ok && terms.length > 0) {
      const present = terms.filter((term) => lowerCorpus.includes(term));
      reasons.push(`matched terms in delivered files: ${present.join(", ")}`);
    }

    return {
      criterion,
      ok,
      detail: ok
        ? reasons.join("; ") || `Verified against delivered files for: ${criterion}`
        : reasons.join("; ") || `Could not verify: ${criterion}`,
    };
  });
}

function parseLlmCriteria(raw: unknown, expected: string[]): CriterionResult[] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const items = (raw as { criteria?: unknown }).criteria;
  if (!Array.isArray(items)) return null;

  const parsed = items
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      if (typeof row.criterion !== "string" || typeof row.ok !== "boolean") return null;
      const detail =
        typeof row.detail === "string" && row.detail.trim()
          ? row.detail.trim()
          : row.ok
            ? `LLM verified: ${row.criterion}`
            : `LLM could not verify: ${row.criterion}`;
      return { criterion: row.criterion.trim(), ok: row.ok, detail };
    })
    .filter((item): item is CriterionResult => item !== null);

  if (parsed.length === 0) return null;

  return expected.map((criterion, index) => {
    const match =
      parsed.find((item) => item.criterion.toLowerCase() === criterion.toLowerCase()) || parsed[index];
    if (!match) {
      return {
        criterion,
        ok: false,
        detail: "LLM verification did not return a result for this criterion",
      };
    }
    return { criterion, ok: match.ok, detail: match.detail };
  });
}

async function verifyCriteriaWithLlm(
  description: string,
  criteria: string[],
  files: Array<{ path: string; content: string }>
): Promise<CriterionResult[] | null> {
  let remaining = MAX_TOTAL_CHARS_FOR_LLM;
  const payloadFiles = files.map((file) => {
    const content = file.content.slice(0, Math.min(MAX_FILE_CHARS_FOR_LLM, remaining));
    remaining = Math.max(0, remaining - content.length);
    return { path: file.path, content };
  });

  try {
    const raw = await llmClient.completeJson(
      TESTING_AGENT_VERIFY_SYSTEM_PROMPT,
      JSON.stringify(
        {
          description,
          acceptanceCriteria: criteria,
          files: payloadFiles,
        },
        null,
        2
      )
    );
    return parseLlmCriteria(raw, criteria);
  } catch (error) {
    if (error instanceof HttpError && error.code === "LLM_NOT_CONFIGURED") {
      return null;
    }
    throw error;
  }
}

export function validateDeveloperDeliverableStructure(taskId: string): {
  passed: boolean;
  detail: string;
} {
  const files = listDeliverableFiles(taskId);
  const nonEmpty = files.filter((relative) => fileIsNonEmptyText(taskId, relative));
  if (nonEmpty.length === 0) {
    return {
      passed: false,
      detail: "No non-empty deliverable files were written by the hired agent(s)",
    };
  }

  for (const relative of files) {
    const contents = readTaskFileIfPresent(taskId, relative);
    if (contents === null || contents.trim().length === 0) {
      return { passed: false, detail: `${relative} is missing or empty` };
    }

    const ext = path.extname(relative).toLowerCase();
    if (ext === ".json") {
      try {
        JSON.parse(contents);
      } catch (error) {
        return {
          passed: false,
          detail:
            error instanceof Error
              ? `${relative} is not valid JSON: ${error.message}`
              : `${relative} is not valid JSON`,
        };
      }
    }
    if (ext === ".js") {
      const error = jsSyntaxError(contents, relative);
      if (error) {
        return { passed: false, detail: `${relative} syntax error: ${error}` };
      }
    }
  }

  return {
    passed: true,
    detail: `Found ${nonEmpty.length} non-empty deliverable file(s): ${nonEmpty.join(", ")}`,
  };
}

export async function verifyDeveloperDeliverablesOnDisk(taskId: string): Promise<VerificationReport> {
  const task = requireTask(taskId);
  const checks: VerificationCheck[] = [];
  const files = listDeliverableFiles(taskId);
  const nonEmpty = files.filter((relative) => fileIsNonEmptyText(taskId, relative));

  checks.push(
    check(
      "deliverable-files",
      nonEmpty.length > 0,
      nonEmpty.length > 0
        ? `Found ${nonEmpty.length} non-empty deliverable file(s): ${nonEmpty.join(", ")}`
        : "No non-empty deliverable files were written by the hired agent(s)"
    )
  );

  const loaded: Array<{ path: string; content: string }> = [];
  for (const relative of files) {
    const contents = readTaskFileIfPresent(taskId, relative);
    const exists = contents !== null && contents.trim().length > 0;
    checks.push(
      check(
        `file:${relative}`,
        exists,
        exists ? `${relative} exists and is non-empty` : `${relative} is missing or empty`
      )
    );
    if (contents === null) continue;
    loaded.push({ path: relative, content: contents });

    const ext = path.extname(relative).toLowerCase();
    if (ext === ".json") {
      try {
        JSON.parse(contents);
        checks.push(check(`json:${relative}`, true, `${relative} is valid JSON`));
      } catch (error) {
        checks.push(
          check(
            `json:${relative}`,
            false,
            error instanceof Error ? `${relative} is not valid JSON: ${error.message}` : `${relative} is not valid JSON`
          )
        );
      }
    }
    if (ext === ".js") {
      const error = jsSyntaxError(contents, relative);
      checks.push(
        check(
          `js-syntax:${relative}`,
          !error,
          error ? `${relative} syntax error: ${error}` : `${relative} parses cleanly`
        )
      );
    }
  }

  const structuralPassed = checks.every((item) => item.ok);
  const criteriaList = splitAcceptanceCriteria(task.acceptanceCriteria);
  const corpus = loaded.map((file) => `${file.path}\n${file.content}`).join("\n\n");

  let criteria: CriterionResult[];
  if (!structuralPassed || loaded.length === 0) {
    criteria = fallbackCriteria(criteriaList, corpus, false);
  } else {
    const llmCriteria = await verifyCriteriaWithLlm(task.description, criteriaList, loaded);
    criteria = llmCriteria
      ? llmCriteria.map((item) =>
          structuralPassed
            ? item
            : {
                ...item,
                ok: false,
                detail: `${item.detail}; one or more deliverable file or syntax checks failed`,
              }
        )
      : fallbackCriteria(criteriaList, corpus, structuralPassed);
  }

  const report: VerificationReport = {
    taskId,
    passed: structuralPassed && criteria.every((item) => item.ok),
    checks,
    criteria,
    verifiedAt: new Date().toISOString(),
  };
  writeTaskFile(taskId, "test-report.json", JSON.stringify(report, null, 2));
  return report;
}
