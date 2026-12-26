import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { HttpError } from "../src/errors";
import {
  MAX_CLARIFY_OPTIONS,
  MAX_CLARIFY_QUESTIONS,
  parseClarifyRequest,
  sanitizeClarifyResponse,
} from "../src/routes/clarify";
import { setLlmClientForTests } from "../src/services/llm";
import { installMocks, startTestServer } from "./helpers";

const gymQuestions = {
  needsClarification: true,
  reason: "The gym site is missing membership, class, and trainer details.",
  questions: [
    {
      id: "membership",
      question: "Which gym memberships should the site show?",
      multiSelect: true,
      options: [
        { title: "Day pass", description: "A one-day visit with a posted price" },
        { title: "Monthly plan", description: "A repeating monthly membership" },
        { title: "Yearly plan", description: "A discounted full-year membership" },
        { title: "Student plan", description: "A lower price for students" },
      ],
    },
    {
      id: "classes",
      question: "How should class booking work?",
      multiSelect: false,
      options: [
        { title: "Show a weekly class list", description: "Visitors can read times and class names" },
        { title: "Book a class spot", description: "Visitors can reserve a place in a class" },
        { title: "Join a waitlist", description: "Visitors can wait if a class is full" },
      ],
    },
  ],
};

describe("clarify sanitizers", () => {
  it("requires a description and accepts optional criteria", () => {
    assert.throws(
      () => parseClarifyRequest({}),
      (error: unknown) => error instanceof HttpError && error.code === "INVALID_REQUEST"
    );
    const parsed = parseClarifyRequest({
      description: "  Make a gym website  ",
      acceptanceCriteria: " Show class times. ",
    });
    assert.equal(parsed.description, "Make a gym website");
    assert.equal(parsed.acceptanceCriteria, "Show class times.");
  });

  it("drops invalid questions and caps questions and options", () => {
    const sanitized = sanitizeClarifyResponse({
      needsClarification: true,
      reason: "Need gym details",
      questions: [
        { id: "bad", question: "", options: [] },
        {
          id: "membership",
          question: "Which memberships should appear?",
          multiSelect: true,
          options: [
            { title: "Day pass", description: "One visit" },
            { title: "Monthly", description: "Pay each month" },
            { title: "Yearly", description: "Pay once a year" },
            { title: "Student", description: "Lower student price" },
            { title: "Family", description: "Should be dropped by the cap" },
            { title: "", description: "missing title" },
          ],
        },
        {
          id: "classes",
          question: "How should classes work?",
          multiSelect: false,
          options: [
            { title: "Show the schedule", description: "List class times" },
            { title: "Book a spot", description: "Reserve a class" },
            { title: "Waitlist", description: "Join if full" },
          ],
        },
        {
          id: "trainers",
          question: "Should trainer profiles appear?",
          multiSelect: false,
          options: [
            { title: "Yes, with bios", description: "Each trainer has a short bio" },
            { title: "No trainer pages", description: "Skip trainer profiles" },
            { title: "Names only", description: "Show trainer names without bios" },
          ],
        },
        {
          id: "extra",
          question: "This fourth question should be dropped",
          multiSelect: false,
          options: [
            { title: "A", description: "Option A" },
            { title: "B", description: "Option B" },
          ],
        },
      ],
    });

    assert.equal(sanitized.needsClarification, true);
    assert.equal(sanitized.questions.length, MAX_CLARIFY_QUESTIONS);
    assert.equal(sanitized.questions[0]?.options.length, MAX_CLARIFY_OPTIONS);
    assert.equal(sanitized.questions[0]?.options.at(-1)?.title, "Student");
    assert.deepEqual(
      sanitized.questions.map((question) => question.id),
      ["membership", "classes", "trainers"]
    );
  });

  it("returns no questions when the model says the prompt is clear", () => {
    const sanitized = sanitizeClarifyResponse({
      needsClarification: false,
      reason: "Prompt is already clear and testable.",
      questions: gymQuestions.questions,
    });
    assert.equal(sanitized.needsClarification, false);
    assert.deepEqual(sanitized.questions, []);
  });
});

describe("POST /api/tasks/clarify", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  before(async () => {
    installMocks();
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
    setLlmClientForTests(null);
  });

  it("rejects a missing description", async () => {
    const result = await server.request("/api/tasks/clarify", {
      method: "POST",
      body: JSON.stringify({ acceptanceCriteria: "Show class times." }),
    });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_REQUEST");
  });

  it("returns no MCQ when the LLM says the prompt is already clear", async () => {
    setLlmClientForTests({
      async completeJson(_system, user) {
        assert.match(user, /online shoe store/i);
        return {
          needsClarification: false,
          reason: "Prompt is already clear and testable.",
          questions: [],
        };
      },
    });

    const result = await server.request("/api/tasks/clarify", {
      method: "POST",
      body: JSON.stringify({
        description:
          "Build me an online shoe store with product listings, a shopping cart, and checkout.",
        acceptanceCriteria:
          "The store lists shoes with prices\nI can add a shoe to the cart and check out",
      }),
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.needsClarification, false);
    assert.deepEqual(result.body.questions, []);
    assert.match(result.body.reason, /clear/i);
  });

  it("returns task-specific MCQs for a vague gym prompt", async () => {
    let capturedSystem = "";
    let capturedUser = "";
    setLlmClientForTests({
      async completeJson(system, user) {
        capturedSystem = system;
        capturedUser = user;
        return gymQuestions;
      },
    });

    const result = await server.request("/api/tasks/clarify", {
      method: "POST",
      body: JSON.stringify({ description: "Make a gym website" }),
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.needsClarification, true);
    assert.equal(result.body.questions.length, 2);
    assert.match(result.body.questions[0].question, /membership/i);
    assert.match(result.body.questions[1].question, /class/i);
    assert.equal(result.body.questions[0].multiSelect, true);
    assert.equal(result.body.questions[0].options.length, 4);
    assert.match(capturedSystem, /gym website/i);
    assert.match(capturedUser, /Make a gym website/);
  });

  it("does not invent questions when the LLM is not configured", async () => {
    setLlmClientForTests(null);
    const previousClaude = process.env.CLAUDE_API_KEY;
    const previousGrok = process.env.GROK_API_KEY;
    const previousGemini = process.env.GEMINI_API_KEY;
    const previousProvider = process.env.LLM_PROVIDER;
    delete process.env.CLAUDE_API_KEY;
    delete process.env.GROK_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.LLM_PROVIDER;

    const result = await server.request("/api/tasks/clarify", {
      method: "POST",
      body: JSON.stringify({ description: "Make a gym website" }),
    });

    if (previousClaude) process.env.CLAUDE_API_KEY = previousClaude;
    if (previousGrok) process.env.GROK_API_KEY = previousGrok;
    if (previousGemini) process.env.GEMINI_API_KEY = previousGemini;
    if (previousProvider) process.env.LLM_PROVIDER = previousProvider;
    installMocks();

    assert.equal(result.status, 503);
    assert.equal(result.body.code, "LLM_NOT_CONFIGURED");
  });
});
