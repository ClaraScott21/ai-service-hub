import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_AI_ACCEPTANCE_CRITERIA,
  ORCHESTRATOR_SYSTEM_PROMPT,
  isVagueAcceptanceCriterion,
  mergeAcceptanceCriteria,
  splitAcceptanceCriteria,
} from "../src/orchestrator";

describe("Orchestrator acceptance-criteria prompt", () => {
  it("tells the LLM to keep the client's criteria intact", () => {
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /Keep the client's original acceptance criteria intact/);
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /Do not rewrite, drop, paraphrase, or repeat them/);
  });

  it("requires additional criteria to be concrete and objectively verifiable", () => {
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /concrete, specific, and objectively verifiable/);
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /pass\/fail/);
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /automated check or a Kleros dispute juror/);
    assert.match(
      ORCHESTRATOR_SYSTEM_PROMPT,
      /observable behavior, elements, counts, or state transitions/
    );
    assert.match(
      ORCHESTRATOR_SYSTEM_PROMPT,
      /Cart updates item quantity and subtotal immediately when adding\/removing a product/
    );
    assert.match(
      ORCHESTRATOR_SYSTEM_PROMPT,
      /Submitting the checkout form displays an order confirmation summary/
    );
  });

  it("forbids vague or subjective AI-added criteria", () => {
    for (const phrase of [
      "looks good",
      "user-friendly",
      "high quality",
      "responsive and modern",
      "works well",
    ]) {
      assert.match(ORCHESTRATOR_SYSTEM_PROMPT, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    }
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /Never use vague or subjective phrases/);
  });

  it("caps additional criteria to a small focused set", () => {
    assert.equal(MAX_AI_ACCEPTANCE_CRITERIA, 4);
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /Append at most 4 additional acceptance criteria/);
    assert.match(ORCHESTRATOR_SYSTEM_PROMPT, /Prefer 2 to 4 crisp items/);
  });
});

describe("acceptance criteria normalization", () => {
  const clientCriteria = "The store shows products with prices\nI can add a product to the cart";

  it("keeps the client's original acceptance criteria intact", () => {
    const merged = mergeAcceptanceCriteria(clientCriteria, "");
    assert.equal(merged, clientCriteria);
  });

  it("does not rewrite or drop the client's own wording, even if it is informal", () => {
    const informal = "Working cart and checkout.";
    const merged = mergeAcceptanceCriteria(
      informal,
      "The website looks good and is user-friendly."
    );
    assert.equal(merged, informal);
    assert.ok(merged.startsWith(informal));
  });

  it("appends concrete AI-added criteria after the client's list", () => {
    const merged = mergeAcceptanceCriteria(
      clientCriteria,
      [
        "Cart updates item quantity and subtotal immediately when adding/removing a product",
        "Submitting the checkout form displays an order confirmation summary",
      ].join("\n")
    );

    assert.equal(
      merged,
      [
        clientCriteria,
        "",
        "1. Cart updates item quantity and subtotal immediately when adding/removing a product",
        "2. Submitting the checkout form displays an order confirmation summary",
      ].join("\n")
    );
  });

  it("drops vague AI-added criteria and duplicate client items", () => {
    const merged = mergeAcceptanceCriteria(
      clientCriteria,
      [
        "1. The store shows products with prices",
        "2. The website looks good",
        "3. The UI is user-friendly",
        "4. The store is high quality",
        "5. The layout is responsive and modern",
        "6. Checkout works well",
        "7. Submitting the checkout form displays an order confirmation summary",
      ].join("\n")
    );

    assert.equal(
      merged,
      `${clientCriteria}\n\n1. Submitting the checkout form displays an order confirmation summary`
    );
    assert.doesNotMatch(merged, /looks good|user-friendly|high quality|responsive and modern|works well/i);
  });

  it("caps AI-added criteria at four items", () => {
    const generated = [
      "Cart updates item quantity and subtotal immediately when adding a product",
      "Submitting the checkout form displays an order confirmation summary",
      "The catalog page lists at least one product with a visible price",
      "Removing a cart item decreases the cart count by one",
      "The checkout form requires a shipping address before submit",
      "The order confirmation summary includes the purchased product names",
    ].join("\n");

    const merged = mergeAcceptanceCriteria(clientCriteria, generated);
    const extras = splitAcceptanceCriteria(merged.slice(clientCriteria.length));
    assert.equal(extras.length, MAX_AI_ACCEPTANCE_CRITERIA);
    assert.match(merged, /Removing a cart item decreases the cart count by one/);
    assert.doesNotMatch(merged, /shipping address/);
    assert.doesNotMatch(merged, /purchased product names/);
  });

  it("accepts an array of generated criteria and ignores non-strings", () => {
    const merged = mergeAcceptanceCriteria(clientCriteria, [
      "Cart updates item quantity and subtotal immediately when adding/removing a product",
      12,
      "Submitting the checkout form displays an order confirmation summary",
    ]);
    assert.match(merged, /Cart updates item quantity and subtotal immediately/);
    assert.match(merged, /order confirmation summary/);
  });

  it("treats listed vague phrases as unverifiable", () => {
    assert.equal(isVagueAcceptanceCriterion("The website looks good"), true);
    assert.equal(isVagueAcceptanceCriterion("The store is user-friendly"), true);
    assert.equal(isVagueAcceptanceCriterion("The design is high quality"), true);
    assert.equal(isVagueAcceptanceCriterion("The layout is responsive and modern"), true);
    assert.equal(isVagueAcceptanceCriterion("Checkout works well for buyers"), true);
    assert.equal(
      isVagueAcceptanceCriterion(
        "Cart updates item quantity and subtotal immediately when adding/removing a product"
      ),
      false
    );
  });
});
