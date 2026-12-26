import type { ClarifyAnswers, ClarifyQuestion } from "./clarifyApi";

export type { ClarifyAnswers, ClarifyQuestion };

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function lower(text: string): string {
  return normalize(text).toLowerCase();
}

function criteriaLines(acceptanceCriteria: string): string[] {
  return acceptanceCriteria
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function optionTitles(question: ClarifyQuestion): string[] {
  return question.options.map((option) => option.title);
}

export function splitClarifyAnswer(answer: string): string[] {
  return answer
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function composeClarifyAnswer(selected: string[], custom: string): string {
  const parts = selected.map((part) => part.trim()).filter(Boolean);
  // Keep in-progress spaces so the Other field can type multi-word answers.
  if (custom.length > 0) parts.push(custom);
  return parts.join(", ");
}

export function parseClarifyAnswer(
  answer: string,
  suggestions: string[]
): { selected: string[]; custom: string } {
  const suggestionLookup = new Map(suggestions.map((item) => [item.toLowerCase(), item]));
  const selected: string[] = [];
  const customParts: string[] = [];

  for (const rawPart of answer.split(",")) {
    const trimmed = rawPart.trim();
    const match = trimmed ? suggestionLookup.get(trimmed.toLowerCase()) : undefined;
    if (match) {
      if (!selected.some((item) => item.toLowerCase() === match.toLowerCase())) {
        selected.push(match);
      }
    } else if (rawPart.length > 0) {
      customParts.push(rawPart);
    }
  }

  let custom = customParts.join(",");
  if (custom.startsWith(" ")) custom = custom.slice(1);
  return { selected, custom };
}

export function toggleClarifyOption(
  answer: string,
  optionTitle: string,
  suggestions: string[],
  multiSelect: boolean
): string {
  const { selected, custom } = parseClarifyAnswer(answer, suggestions);
  const alreadySelected = selected.some((item) => item.toLowerCase() === optionTitle.toLowerCase());

  if (!multiSelect) {
    return composeClarifyAnswer(alreadySelected ? [] : [optionTitle], custom);
  }

  const nextSelected = alreadySelected
    ? selected.filter((item) => item.toLowerCase() !== optionTitle.toLowerCase())
    : [...selected, optionTitle];
  return composeClarifyAnswer(nextSelected, custom);
}

export function setClarifyCustomAnswer(
  answer: string,
  suggestions: string[],
  custom: string,
  multiSelect: boolean
): string {
  const { selected } = parseClarifyAnswer(answer, suggestions);
  const nextSelected = multiSelect ? selected : selected.slice(0, 1);
  return composeClarifyAnswer(nextSelected, custom);
}

function alreadyHasLine(existing: string[], candidate: string): boolean {
  const needle = lower(candidate);
  return existing.some((line) => lower(line) === needle || lower(line).includes(needle));
}

function appendUniqueLines(existingText: string, newLines: string[]): string {
  const existing = criteriaLines(existingText);
  const next = [...existing];
  for (const line of newLines) {
    const trimmed = line.trim();
    if (!trimmed || alreadyHasLine(next, trimmed)) continue;
    next.push(trimmed);
  }
  return next.join("\n");
}

export function applyClarifications(
  description: string,
  acceptanceCriteria: string,
  answers: ClarifyAnswers,
  questions: ClarifyQuestion[]
): { description: string; acceptanceCriteria: string } {
  const detailLines: string[] = [];
  const nextCriteriaLines: string[] = [];

  for (const question of questions) {
    const answer = normalize(answers[question.id] ?? "");
    if (!answer) continue;
    detailLines.push(`${question.question} ${answer}`);
    const criterion = `${question.question.replace(/\?+$/, "")}: ${answer}`;
    nextCriteriaLines.push(criterion);
  }

  const uniqueDetails = detailLines.filter((line) => !lower(description).includes(lower(line)));
  const nextDescription =
    uniqueDetails.length === 0
      ? description.trim()
      : `${description.trim()}\n\nClarified details:\n${uniqueDetails.map((line) => `- ${line}`).join("\n")}`;

  return {
    description: nextDescription,
    acceptanceCriteria: appendUniqueLines(acceptanceCriteria, nextCriteriaLines),
  };
}
