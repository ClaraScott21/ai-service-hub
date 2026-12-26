export type PromptTopic = "store" | "portfolio" | "dashboard" | "booking" | "general";

export type ClarifySelectMode = "single" | "multi";

export type ClarifyOption = {
  title: string;
  description?: string;
};

export type ClarifyQuestion = {
  id: string;
  question: string;
  suggestions: string[];
  placeholder: string;
  selectMode: ClarifySelectMode;
  options: ClarifyOption[];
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

function makeQuestion(
  id: string,
  question: string,
  selectMode: ClarifySelectMode,
  options: ClarifyOption[],
  placeholder: string
): ClarifyQuestion {
  return {
    id,
    question,
    selectMode,
    options,
    suggestions: options.map((option) => option.title),
    placeholder,
  };
}

function questionsForTopic(topic: PromptTopic): ClarifyQuestion[] {
  if (topic === "store") {
    return [
      makeQuestion(
        FEATURE_QUESTION_ID,
        "What must a shopper be able to do on this store?",
        "multi",
        [
          { title: "See products and prices", description: "Browse the catalog with visible prices" },
          { title: "Add items to a cart", description: "Collect items before paying" },
          { title: "Check out", description: "Complete a simple checkout flow" },
          { title: "Search for a product", description: "Find items by name or keyword" },
        ],
        "Example: see shoes, add to cart, and check out"
      ),
      makeQuestion(
        STYLE_QUESTION_ID,
        "How should the store look?",
        "single",
        [
          { title: "Clean and simple", description: "Plenty of space and easy-to-read type" },
          { title: "Bold colors", description: "High-contrast accents and strong headings" },
          { title: "Dark theme", description: "Dark background with light text" },
          { title: "Lots of product photos", description: "Large images lead each listing" },
        ],
        "Example: clean layout with large shoe photos"
      ),
      makeQuestion(
        NOT_INCLUDED_QUESTION_ID,
        "What is not included, so the pass/fail list stays clear?",
        "multi",
        [
          { title: "Real card payments", description: "Checkout can stay a demo flow" },
          { title: "User login", description: "No accounts or saved profiles" },
          { title: "Shipping tracking", description: "No live delivery updates" },
          { title: "Admin dashboard", description: "No back-office inventory tools" },
        ],
        "Example: real payments and user login are not included"
      ),
    ];
  }

  if (topic === "portfolio") {
    return [
      makeQuestion(
        FEATURE_QUESTION_ID,
        "Which pages or sections must this site include?",
        "multi",
        [
          { title: "Home page", description: "A clear first screen with the main intro" },
          { title: "About me", description: "A short bio or background section" },
          { title: "Work samples", description: "Projects or case studies to browse" },
          { title: "Contact form", description: "A way to send a message" },
        ],
        "Example: home, about, work samples, and contact"
      ),
      makeQuestion(
        STYLE_QUESTION_ID,
        "How should the portfolio look?",
        "single",
        [
          { title: "Clean and simple", description: "Quiet layout that keeps the work in focus" },
          { title: "Lots of photos", description: "Large images of projects and process" },
          { title: "Dark theme", description: "Dark background with light text" },
          { title: "Bold headings", description: "Large type and strong section titles" },
        ],
        "Example: lots of project photos on a clean page"
      ),
      makeQuestion(
        NOT_INCLUDED_QUESTION_ID,
        "What is not included, so the pass/fail list stays clear?",
        "multi",
        [
          { title: "Blog", description: "No articles or news posts" },
          { title: "User login", description: "No accounts or saved profiles" },
          { title: "Online payments", description: "No checkout or paid downloads" },
          { title: "Live chat", description: "No real-time messaging widget" },
        ],
        "Example: no blog and no user login"
      ),
    ];
  }

  if (topic === "dashboard") {
    return [
      makeQuestion(
        FEATURE_QUESTION_ID,
        "What should this dashboard help someone see or do?",
        "multi",
        [
          { title: "See totals at a glance", description: "Key numbers visible on the first screen" },
          { title: "Filter by date", description: "Narrow the view to a chosen range" },
          { title: "See a chart", description: "One simple visual of the main metric" },
          { title: "Export a list", description: "Download the current table or rows" },
        ],
        "Example: see sales totals and filter by date"
      ),
      makeQuestion(
        STYLE_QUESTION_ID,
        "How should the dashboard look?",
        "single",
        [
          { title: "Clean and simple", description: "Quiet cards and easy scanning" },
          { title: "Dark theme", description: "Dark background with light text" },
          { title: "Big numbers", description: "Totals stand out at a large size" },
          { title: "Colorful charts", description: "Charts use distinct accent colors" },
        ],
        "Example: big numbers and one simple chart"
      ),
      makeQuestion(
        NOT_INCLUDED_QUESTION_ID,
        "What is not included, so the pass/fail list stays clear?",
        "multi",
        [
          { title: "User login", description: "No accounts or saved profiles" },
          { title: "Live company data", description: "Sample or static numbers are enough" },
          { title: "Payments", description: "No billing or checkout" },
          { title: "Email alerts", description: "No automated notifications" },
        ],
        "Example: no live company data and no user login"
      ),
    ];
  }

  if (topic === "booking") {
    return [
      makeQuestion(
        FEATURE_QUESTION_ID,
        "What must a visitor be able to do?",
        "multi",
        [
          { title: "See open times", description: "Available slots are listed clearly" },
          { title: "Book a spot", description: "Reserve a time or table" },
          { title: "See the menu", description: "Browse offerings before booking" },
          { title: "Get a confirmation", description: "See that the booking was recorded" },
        ],
        "Example: see open times and book a table"
      ),
      makeQuestion(
        STYLE_QUESTION_ID,
        "How should the booking page look?",
        "single",
        [
          { title: "Clean and simple", description: "Easy scanning of times and actions" },
          { title: "Warm colors", description: "Soft, inviting accent colors" },
          { title: "Lots of photos", description: "Images of the place or event" },
          { title: "Dark theme", description: "Dark background with light text" },
        ],
        "Example: warm colors with photos of the restaurant"
      ),
      makeQuestion(
        NOT_INCLUDED_QUESTION_ID,
        "What is not included, so the pass/fail list stays clear?",
        "multi",
        [
          { title: "Real payments", description: "Booking can stay a demo flow" },
          { title: "Email reminders", description: "No automated follow-up messages" },
          { title: "User accounts", description: "No login or saved profiles" },
          { title: "Staff calendar sync", description: "No live staff scheduling" },
        ],
        "Example: no real payments and no email reminders"
      ),
    ];
  }

  return [
    makeQuestion(
      FEATURE_QUESTION_ID,
      "What must a visitor be able to see or do?",
      "multi",
      [
        { title: "See the main info", description: "The key content is on the first screen" },
        { title: "Fill in a form", description: "A visitor can submit details" },
        { title: "Browse a list", description: "Items or pages can be scanned quickly" },
        { title: "Open a contact page", description: "There is a clear way to get in touch" },
      ],
      "Example: see the main info and send a contact form"
    ),
    makeQuestion(
      STYLE_QUESTION_ID,
      "How should it look?",
      "single",
      [
        { title: "Clean and simple", description: "Plenty of space and easy-to-read type" },
        { title: "Bold colors", description: "High-contrast accents and strong headings" },
        { title: "Dark theme", description: "Dark background with light text" },
        { title: "Lots of photos", description: "Large images lead the layout" },
      ],
      "Example: clean and simple with a dark theme"
    ),
    makeQuestion(
      NOT_INCLUDED_QUESTION_ID,
      "What is not included, so the pass/fail list stays clear?",
      "multi",
      [
        { title: "Real payments", description: "No live checkout or card capture" },
        { title: "User login", description: "No accounts or saved profiles" },
        { title: "Live chat", description: "No real-time messaging widget" },
        { title: "Admin tools", description: "No back-office management screens" },
      ],
      "Example: real payments and user login are not included"
    ),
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
  selectMode: ClarifySelectMode
): string {
  const { selected, custom } = parseClarifyAnswer(answer, suggestions);
  const alreadySelected = selected.some((item) => item.toLowerCase() === optionTitle.toLowerCase());

  if (selectMode === "single") {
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
  selectMode: ClarifySelectMode
): string {
  const { selected } = parseClarifyAnswer(answer, suggestions);
  const nextSelected = selectMode === "single" ? selected.slice(0, 1) : selected;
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

function featureCriteriaLines(topic: PromptTopic, answer: string): string[] {
  return splitClarifyAnswer(answer).map((part) => {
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
