import type { Hex, TaskRecord } from "@shared/types";
import { evidenceLinkProblem, type EvidenceInput } from "../../lib/evidence";

/** Title of the evidence. Also used to find it on the blockchain. */
export const REASON_TITLE = "Client's reason for the dispute";

/** The client's answers in the reason form. */
export interface DisputeReason {
  /** Lines of the acceptance criteria, exactly as they are in the confirmed list. */
  unmet: string[];
  expected: string;
  actual: string;
  howToCheck: string;
  screenshotLink: string;
}

const EMPTY_REASON: DisputeReason = {
  unmet: [],
  expected: "",
  actual: "",
  howToCheck: "",
  screenshotLink: "",
};

/** One checkbox for each line of the confirmed list. */
export function criteriaOf(task: TaskRecord): string[] {
  const lines = task.acceptanceCriteria.split(/\r?\n/).map((line) => line.trim());
  return [...new Set(lines.filter(Boolean))];
}

/** Returns the first problem to show, or null when the form is complete. */
export function reasonProblem(reason: DisputeReason): string | null {
  if (reason.unmet.length === 0) return "Tick at least one criterion that is not met.";
  if (!reason.expected.trim()) return "Write the result you expected.";
  if (!reason.actual.trim()) return "Write the result you got.";
  if (!reason.howToCheck.trim()) return "Write how jurors can check it.";
  if (!reason.screenshotLink.trim()) return "Add a link to a screenshot.";
  return evidenceLinkProblem(reason.screenshotLink.trim());
}

/** The one evidence text for jurors: the task as it was agreed, then the client's answers. */
export function reasonEvidence(task: TaskRecord, reason: DisputeReason): EvidenceInput {
  const section = (title: string, text: string) => `${title}:\n${text.trim()}`;
  return {
    name: REASON_TITLE,
    description: [
      section("Client's request", task.description),
      section("Full acceptance criteria, confirmed by the client", task.acceptanceCriteria),
      section(
        "Criteria that are not met, according to the client",
        reason.unmet.map((line) => `- ${line}`).join("\n")
      ),
      section("Expected result", reason.expected),
      section("Actual result", reason.actual),
      section("How to check", reason.howToCheck),
    ].join("\n\n"),
    fileURI: reason.screenshotLink.trim(),
  };
}

const reasonKey = (taskId: string) => `agenttrust.disputeReason.${taskId}`;
const evidenceTxKey = (taskId: string) => `agenttrust.disputeEvidenceTx.${taskId}`;

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked. The answers then last until the page is refreshed.
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Kept in this browser, so the answers are still there if the second confirmation fails. */
export function saveReason(taskId: string, reason: DisputeReason) {
  save(reasonKey(taskId), JSON.stringify(reason));
}

export function readReason(task: TaskRecord): DisputeReason {
  let saved: Partial<Record<keyof DisputeReason, unknown>> = {};
  try {
    saved = JSON.parse(read(reasonKey(task.id)) ?? "{}") ?? {};
  } catch {
    // Unreadable answers count as no answers.
  }
  const text = (key: "expected" | "actual" | "howToCheck" | "screenshotLink") =>
    typeof saved[key] === "string" ? (saved[key] as string) : EMPTY_REASON[key];
  return {
    unmet: criteriaOf(task).filter(
      (line) => Array.isArray(saved.unmet) && saved.unmet.includes(line)
    ),
    expected: text("expected"),
    actual: text("actual"),
    howToCheck: text("howToCheck"),
    screenshotLink: text("screenshotLink"),
  };
}

/** The last evidence transaction that was sent. It may still be waiting for the network. */
export function saveEvidenceTx(taskId: string, hash: Hex) {
  save(evidenceTxKey(taskId), hash);
}

export function readEvidenceTx(taskId: string): Hex | undefined {
  return (read(evidenceTxKey(taskId)) as Hex | null) ?? undefined;
}
