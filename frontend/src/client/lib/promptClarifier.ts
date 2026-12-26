export type PromptTopic = "store" | "portfolio" | "dashboard" | "booking" | "general";

export type ClarifyQuestion = {
  id: string;
  question: string;
  suggestions: string[];
  placeholder: string;
};

export type ClarifyAnswers = Record<string, string>;

export type ClarityAnalysis = {
  needsClarification: boolean;
  reasons: string[];
  topic: PromptTopic;
  questions: ClarifyQuestion[];
};

const SUBJECTIVE_WORDS = [
  "nice",
  "good",
  "cool",
  "simple",
  "modern",
  "awesome",
  "beautiful",
  "pretty",
  "clean",
  "professional",
  "sleek",
  "amazing",
  "great",
  "user-friendly",
  "user friendly",
];

const CONCRETE_HINTS = [
  "product",
  "listing",
  "cart",
  "checkout",
  "price",
  "search",
  "filter",
  "login",
  "page",
  "gallery",
  "contact",
  "chart",
  "booking",
  "menu",
  "calendar",
  "form",
  "map",
  "blog",
  "dashboard",
  "payment",
  "inventory",
  "order",
  "account",
  "profile",
  "upload",
  "download",
  "export",
  "table",
  "reservation",
  "appointment",
];

const FEATURE_QUESTION_ID = "features";
const STYLE_QUESTION_ID = "style";
const NOT_INCLUDED_QUESTION_ID = "not-included";

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function lower(text: string): string {
  return normalize(text).toLowerCase();
}

function hasWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

function hasAnyWord(text: string, words: string[]): boolean {
  return words.some((word) => hasWord(text, word));
}

function hasConcreteHint(text: string): boolean {
  return CONCRETE_HINTS.some((hint) => lower(text).includes(hint));
}

function criteriaLines(acceptanceCriteria: string): string[] {
  return acceptanceCriteria
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function isSubjectiveWithoutConcrete(text: string): boolean {
  return hasAnyWord(text, SUBJECTIVE_WORDS) && !hasConcreteHint(text);
}

function isDescriptionVague(description: string): boolean {
  const text = normalize(description);
  if (!text) return true;
  if (text.length < 60) return true;
  return isSubjectiveWithoutConcrete(text);
}

function isCriteriaVague(acceptanceCriteria: string): boolean {
  const lines = criteriaLines(acceptanceCriteria);
  const text = normalize(acceptanceCriteria);
  if (!text || lines.length === 0) return true;
  if (text.length < 40) return true;
  if (lines.length === 1 && text.length < 60 && isSubjectiveWithoutConcrete(text)) return true;
  if (lines.every((line) => isSubjectiveWithoutConcrete(line) && line.length < 40)) return true;
  return false;
}

export function detectPromptTopic(description: string, acceptanceCriteria = ""): PromptTopic {
  const text = lower(`${description} ${acceptanceCriteria}`);
  if (/\b(store|shop|e-?commerce|cart|checkout|product listings?)\b/.test(text)) return "store";
  if (/\b(portfolio|personal (site|website)|agency|freelance)\b/.test(text)) return "portfolio";
  if (/\b(dashboard|tracker|analytics|metrics)\b/.test(text)) return "dashboard";
  if (/\b(booking|book a|event|restaurant|reservation|appointment)\b/.test(text)) return "booking";
  return "general";
}

function questionsForTopic(topic: PromptTopic): ClarifyQuestion[] {
  if (topic === "store") {
    return [
      {
        id: FEATURE_QUESTION_ID,
        question: "What must a shopper be able to do on this store?",
        suggestions: ["See products and prices", "Add items to a cart", "Check out", "Search for a product"],
        placeholder: "Example: see shoes, add to cart, and check out",
      },
      {
        id: STYLE_QUESTION_ID,
        question: "How should the store look?",
        suggestions: ["Clean and simple", "Bold colors", "Dark theme", "Lots of product photos"],
        placeholder: "Example: clean layout with large shoe photos",
      },
      {
        id: NOT_INCLUDED_QUESTION_ID,
        question: "What is not included, so the pass/fail list stays clear?",
        suggestions: ["Real card payments", "User login", "Shipping tracking", "Admin dashboard"],
        placeholder: "Example: real payments and user login are not included",
      },
    ];
  }

  if (topic === "portfolio") {
    return [
      {
        id: FEATURE_QUESTION_ID,
        question: "Which pages or sections must this site include?",
        suggestions: ["Home page", "About me", "Work samples", "Contact form"],
        placeholder: "Example: home, about, work samples, and contact",
      },
      {
        id: STYLE_QUESTION_ID,
        question: "How should the portfolio look?",
        suggestions: ["Clean and simple", "Lots of photos", "Dark theme", "Bold headings"],
        placeholder: "Example: lots of project photos on a clean page",
      },
      {
        id: NOT_INCLUDED_QUESTION_ID,
        question: "What is not included, so the pass/fail list stays clear?",
        suggestions: ["Blog", "User login", "Online payments", "Live chat"],
        placeholder: "Example: no blog and no user login",
      },
    ];
  }

  if (topic === "dashboard") {
    return [
      {
        id: FEATURE_QUESTION_ID,
        question: "What should this dashboard help someone see or do?",
        suggestions: ["See totals at a glance", "Filter by date", "See a chart", "Export a list"],
        placeholder: "Example: see sales totals and filter by date",
      },
      {
        id: STYLE_QUESTION_ID,
        question: "How should the dashboard look?",
        suggestions: ["Clean and simple", "Dark theme", "Big numbers", "Colorful charts"],
        placeholder: "Example: big numbers and one simple chart",
      },
      {
        id: NOT_INCLUDED_QUESTION_ID,
        question: "What is not included, so the pass/fail list stays clear?",
        suggestions: ["User login", "Live company data", "Payments", "Email alerts"],
        placeholder: "Example: no live company data and no user login",
      },
    ];
  }

  if (topic === "booking") {
    return [
      {
        id: FEATURE_QUESTION_ID,
        question: "What must a visitor be able to do?",
        suggestions: ["See open times", "Book a spot", "See the menu", "Get a confirmation"],
        placeholder: "Example: see open times and book a table",
      },
      {
        id: STYLE_QUESTION_ID,
        question: "How should the booking page look?",
        suggestions: ["Clean and simple", "Warm colors", "Lots of photos", "Dark theme"],
        placeholder: "Example: warm colors with photos of the restaurant",
      },
      {
        id: NOT_INCLUDED_QUESTION_ID,
        question: "What is not included, so the pass/fail list stays clear?",
        suggestions: ["Real payments", "Email reminders", "User accounts", "Staff calendar sync"],
        placeholder: "Example: no real payments and no email reminders",
      },
    ];
  }

  return [
    {
      id: FEATURE_QUESTION_ID,
      question: "What must a visitor be able to see or do?",
      suggestions: ["See the main info", "Fill in a form", "Browse a list", "Open a contact page"],
      placeholder: "Example: see the main info and send a contact form",
    },
    {
      id: STYLE_QUESTION_ID,
      question: "How should it look?",
      suggestions: ["Clean and simple", "Bold colors", "Dark theme", "Lots of photos"],
      placeholder: "Example: clean and simple with a dark theme",
    },
    {
      id: NOT_INCLUDED_QUESTION_ID,
      question: "What is not included, so the pass/fail list stays clear?",
      suggestions: ["Real payments", "User login", "Live chat", "Admin tools"],
      placeholder: "Example: real payments and user login are not included",
    },
  ];
}

export function analyzePromptClarity(
  description: string,
  acceptanceCriteria: string
): ClarityAnalysis {
  const reasons: string[] = [];
  if (isDescriptionVague(description)) {
    reasons.push("The task description is short or still uses vague words.");
  }
  if (isCriteriaVague(acceptanceCriteria)) {
    reasons.push("The acceptance criteria are empty, brief, or hard to check.");
  }

  const topic = detectPromptTopic(description, acceptanceCriteria);
  return {
    needsClarification: reasons.length > 0,
    reasons,
    topic,
    questions: questionsForTopic(topic),
  };
}

function splitAnswerParts(answer: string): string[] {
  return answer
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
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

function featureCriteriaLines(topic: PromptTopic, answer: string): string[] {
  return splitAnswerParts(answer).map((part) => {
    const text = part.replace(/^[.]+|[.]+$/g, "");
    if (topic === "store") return `A shopper can ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    if (topic === "dashboard") return `The dashboard lets someone ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    return `A visitor can ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  });
}

function styleCriteriaLine(answer: string): string {
  return `The page looks like this: ${normalize(answer)}`;
}

function notIncludedLine(answer: string): string {
  const cleaned = normalize(answer).replace(/^not included:\s*/i, "");
  return `Not included: ${cleaned}`;
}

function descriptionDetailLines(answers: ClarifyAnswers): string[] {
  const lines: string[] = [];
  const features = normalize(answers[FEATURE_QUESTION_ID] ?? "");
  const style = normalize(answers[STYLE_QUESTION_ID] ?? "");
  const notIncluded = normalize(answers[NOT_INCLUDED_QUESTION_ID] ?? "");
  if (features) lines.push(`Must-have features: ${features}`);
  if (style) lines.push(`Look and feel: ${style}`);
  if (notIncluded) lines.push(`Not included: ${notIncluded.replace(/^not included:\s*/i, "")}`);
  return lines;
}

export function applyClarifications(
  description: string,
  acceptanceCriteria: string,
  answers: ClarifyAnswers
): { description: string; acceptanceCriteria: string } {
  const topic = detectPromptTopic(description, acceptanceCriteria);
  const features = normalize(answers[FEATURE_QUESTION_ID] ?? "");
  const style = normalize(answers[STYLE_QUESTION_ID] ?? "");
  const notIncluded = normalize(answers[NOT_INCLUDED_QUESTION_ID] ?? "");

  const detailLines = descriptionDetailLines(answers).filter(
    (line) => !lower(description).includes(lower(line))
  );
  const nextDescription =
    detailLines.length === 0
      ? description.trim()
      : `${description.trim()}\n\nClarified details:\n${detailLines.map((line) => `- ${line}`).join("\n")}`;

  const nextCriteriaLines: string[] = [];
  if (features) nextCriteriaLines.push(...featureCriteriaLines(topic, features));
  if (style) nextCriteriaLines.push(styleCriteriaLine(style));
  if (notIncluded) nextCriteriaLines.push(notIncludedLine(notIncluded));

  return {
    description: nextDescription,
    acceptanceCriteria: appendUniqueLines(acceptanceCriteria, nextCriteriaLines),
  };
}
