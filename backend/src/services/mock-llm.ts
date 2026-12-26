import { HttpError } from "../errors";
import { TEST_AI_LABEL } from "./test-ai-label";

/**
 * Local test mode (MOCK_LLM=true). Fixed answers for each prompt in this backend, so the whole
 * flow can be tried without calling an AI provider. Every answer says that it is from the TEST AI.
 * config.ts decides if this mode is on. It never is in production.
 */

/** The agents send JSON. A retry adds text after it, so the exact shape is not guaranteed. */
function briefOf(user: string): { description: string; acceptanceCriteria: string } {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(user) as Record<string, unknown>;
  } catch {
    // The site then shows no request text.
  }
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    description: text(parsed.description),
    acceptanceCriteria: text(parsed.acceptanceCriteria),
  };
}

const QUESTIONS = {
  needsClarification: true,
  reason: `${TEST_AI_LABEL}: fixed questions. No AI model read your task.`,
  questions: [
    {
      id: "test-features",
      question: `${TEST_AI_LABEL}: Which features do you want?`,
      multiSelect: true,
      options: [
        { title: "Product list", description: "Shows each item with its name and price." },
        { title: "Cart", description: "Visitors can add items and change the quantity." },
        { title: "Checkout", description: "Visitors get an order confirmation." },
      ],
    },
    {
      id: "test-visitors",
      question: `${TEST_AI_LABEL}: Who will use the site?`,
      multiSelect: false,
      options: [
        { title: "Local customers", description: "People who live near the business." },
        { title: "Online customers", description: "People who order from anywhere." },
        { title: "Tourists", description: "People who visit for a short time." },
      ],
    },
  ],
};

const PLAN = {
  summary: `${TEST_AI_LABEL}: fixed plan. No AI model read the task.`,
  selectedAgents: ["backend_agent", "frontend_agent", "design_agent", "testing_agent"],
  subtasks: [
    {
      assignedAgent: "backend_agent",
      description: `${TEST_AI_LABEL}: write sample items and the cart logic`,
    },
    {
      assignedAgent: "frontend_agent",
      description: `${TEST_AI_LABEL}: build a sample page with items, search, cart and checkout`,
    },
    {
      assignedAgent: "design_agent",
      description: `${TEST_AI_LABEL}: make a sample logo and styles`,
    },
    {
      assignedAgent: "testing_agent",
      description: `${TEST_AI_LABEL}: run the normal file checks on the sample site`,
    },
  ],
  acceptanceCriteria: [
    `1. ${TEST_AI_LABEL}: each item shows its name and price`,
    `2. ${TEST_AI_LABEL}: checkout shows an order confirmation`,
  ].join("\n"),
};

const DESIGN = {
  brandName: `${TEST_AI_LABEL} sample site`,
  tagline: "Made by the local test mode, not by an AI model",
  palette: {
    ink: "#0f172a",
    accent: "#0f766e",
    background: "#f8fafc",
    card: "#ffffff",
    muted: "#475569",
  },
  stylesCss: `body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
.test-ai { margin: 0; padding: 12px 16px; background: #facc15; color: #000; font-weight: 700; text-align: center; }
header, main { max-width: 900px; margin: 0 auto; padding: 16px; }
header { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; }
.card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; margin: 0 0 16px; }
.request { white-space: pre-wrap; overflow-wrap: anywhere; color: #475569; }
button { background: #0f766e; color: #ffffff; border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer; }
input { padding: 10px; border: 1px solid #94a3b8; border-radius: 8px; max-width: 100%; box-sizing: border-box; }`,
  logoSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 48" width="160" height="48" role="img" aria-label="${TEST_AI_LABEL}"><rect width="160" height="48" rx="10" fill="#facc15"/><text x="80" y="31" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#000000">${TEST_AI_LABEL}</text></svg>`,
};

function backendOutput(user: string) {
  const brief = briefOf(user);
  return {
    data: {
      title: `${TEST_AI_LABEL} sample site`,
      notice: `${TEST_AI_LABEL}: sample content. No AI model made this site.`,
      // Shown on the page as the request, not as a promise that the site does it.
      request: brief.description,
      requestedCriteria: brief.acceptanceCriteria,
      items: [1, 2, 3, 4].map((number) => ({
        id: `test-item-${number}`,
        name: `${TEST_AI_LABEL} item ${number}`,
        priceUsd: number * 5,
        description: "Sample item from the local test mode.",
      })),
    },
    storeJs: `window.SiteStore = (function () {
  var cart = {};
  return {
    cart: cart,
    add: function (id) { cart[id] = (cart[id] || 0) + 1; },
    setQuantity: function (id, quantity) { if (quantity > 0) cart[id] = quantity; else delete cart[id]; },
    remove: function (id) { delete cart[id]; },
    total: function (items) { return items.reduce(function (sum, item) { return sum + item.priceUsd * (cart[item.id] || 0); }, 0); },
    canCheckout: function () { return Object.keys(cart).length > 0; },
    clear: function () { Object.keys(cart).forEach(function (id) { delete cart[id]; }); }
  };
})();`,
  };
}

const FRONTEND = {
  indexHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${TEST_AI_LABEL} sample site</title>
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <p class="test-ai">${TEST_AI_LABEL}: this is a fixed sample site from the local test mode. No AI model made it.</p>
  <header><img src="./logo.svg" alt="${TEST_AI_LABEL} logo"><h1>Sample site</h1></header>
  <main>
    <section class="card"><h2>What the client asked for</h2><p class="request" id="request"></p><h3>Requested criteria</h3><p class="request" id="criteria"></p></section>
    <p><label>Search items <input id="search" type="search"></label></p>
    <section class="grid" id="items" aria-label="Items"></section>
    <section class="card"><h2>Cart</h2><div id="cart"></div><p>Total: <strong id="total"></strong></p>
      <form id="checkout"><label>Name <input id="name" required></label> <button type="submit">Checkout</button></form>
      <p id="confirmation" role="status"></p>
    </section>
  </main>
  <script src="./store.js"></script>
  <script src="./app.js"></script>
</body>
</html>`,
  appJs: `(function () {
  var store = window.SiteStore, items = [];
  function byId(id) { return document.getElementById(id); }
  function make(tag, text) { var node = document.createElement(tag); node.textContent = text; return node; }
  function showItems() {
    var search = byId("search").value.toLowerCase();
    byId("items").replaceChildren.apply(byId("items"), items.filter(function (item) {
      return item.name.toLowerCase().includes(search);
    }).map(function (item) {
      var card = make("article", ""), button = make("button", "Add to cart");
      card.className = "card";
      button.type = "button";
      button.addEventListener("click", function () { store.add(item.id); showCart(); });
      card.append(make("h3", item.name), make("p", item.description), make("p", "$" + item.priceUsd), button);
      return card;
    }));
  }
  function showCart() {
    var rows = items.filter(function (item) { return store.cart[item.id]; }).map(function (item) {
      var row = make("p", item.name + " "), input = make("input", "");
      input.type = "number"; input.min = "0"; input.value = store.cart[item.id];
      input.setAttribute("aria-label", "Quantity of " + item.name);
      input.addEventListener("change", function () { store.setQuantity(item.id, Math.floor(Number(input.value)) || 0); showCart(); });
      row.append(input);
      return row;
    });
    byId("cart").replaceChildren.apply(byId("cart"), rows.length ? rows : [make("p", "The cart is empty.")]);
    byId("total").textContent = "$" + store.total(items);
  }
  byId("search").addEventListener("input", showItems);
  byId("checkout").addEventListener("submit", function (event) {
    event.preventDefault();
    if (!store.canCheckout()) { byId("confirmation").textContent = "Add an item first."; return; }
    byId("confirmation").textContent = "${TEST_AI_LABEL} order confirmation for " + byId("name").value + ". Total $" + store.total(items) + ". Nothing was sold.";
    store.clear();
    showCart();
  });
  fetch("./data.json").then(function (response) { return response.json(); }).then(function (data) {
    items = data.items;
    byId("request").textContent = data.request;
    byId("criteria").textContent = data.requestedCriteria;
    showItems();
    showCart();
  });
})();`,
};

/** For files from developer agents. The test mode cannot judge them, so nothing passes. */
function testingOutput(user: string) {
  let criteria: unknown;
  try {
    criteria = (JSON.parse(user) as { acceptanceCriteria?: unknown }).acceptanceCriteria;
  } catch {
    criteria = [];
  }
  return {
    criteria: (Array.isArray(criteria) ? criteria : []).map((criterion) => ({
      criterion,
      ok: false,
      detail: `${TEST_AI_LABEL}: not checked. The test mode cannot judge these files.`,
    })),
  };
}

export async function mockLlmResponse(system: string, user: string): Promise<unknown> {
  if (system.startsWith("You help a client clarify a software task")) return QUESTIONS;
  if (system.startsWith("You are the AgentTrust Orchestrator")) return PLAN;
  if (system.startsWith("You are the AgentTrust Design Agent")) return DESIGN;
  if (system.startsWith("You are the AgentTrust Backend Agent")) return backendOutput(user);
  if (system.startsWith("You are the AgentTrust Frontend Agent")) return FRONTEND;
  if (system.startsWith("You are the AgentTrust Testing Agent")) return testingOutput(user);
  throw new HttpError(500, "TEST_AI_UNKNOWN_PROMPT", `${TEST_AI_LABEL} has no answer for this prompt`);
}
