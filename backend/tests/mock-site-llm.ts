import type { LlmClient } from "../src/services/llm";
import { DESIGN_AGENT_SYSTEM_PROMPT } from "../src/agents/design";
import { BACKEND_AGENT_SYSTEM_PROMPT } from "../src/agents/backend-agent";
import { FRONTEND_AGENT_SYSTEM_PROMPT } from "../src/agents/frontend";
import { TESTING_AGENT_VERIFY_SYSTEM_PROMPT } from "../src/agents/non-website-verify";

export interface MockSiteTheme {
  kind: "coffee" | "photo" | "shoe" | "generic";
  brandName: string;
  tagline: string;
  itemNoun: string;
  items: Array<Record<string, string | number>>;
}

function parseUser(user: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(user) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fall through to a description-only payload.
  }
  return { description: user, acceptanceCriteria: user };
}

function textOf(user: string): string {
  const parsed = parseUser(user);
  return `${parsed.description || ""} ${parsed.acceptanceCriteria || ""} ${parsed.clientAcceptanceCriteria || ""}`.toLowerCase();
}

export function themeForPrompt(user: string): MockSiteTheme {
  const text = textOf(user);
  if (/\b(coffee|cafe|café|espresso|latte)\b/.test(text)) {
    return {
      kind: "coffee",
      brandName: "Harbor Roast",
      tagline: "Specialty coffee, roasted for the neighborhood.",
      itemNoun: "menu item",
      items: [
        { id: "harbor-espresso", name: "Harbor Espresso", category: "espresso", priceUsd: 3.5, description: "Double shot with cocoa finish." },
        { id: "cedar-latte", name: "Cedar Latte", category: "milk", priceUsd: 4.75, description: "Steamed milk and cedar honey." },
        { id: "night-filter", name: "Night Filter", category: "filter", priceUsd: 4.25, description: "Slow filter coffee for late hours." },
        { id: "cardamom-bun", name: "Cardamom Bun", category: "bakery", priceUsd: 3.25, description: "Warm bun with cardamom sugar." },
      ],
    };
  }
  if (/\b(photo|photographer|portfolio|gallery)\b/.test(text)) {
    return {
      kind: "photo",
      brandName: "Lumen Studio",
      tagline: "Portrait and travel photography.",
      itemNoun: "gallery piece",
      items: [
        { id: "ridge-light", name: "Ridge Light", category: "travel", description: "Dawn light over a mountain ridge." },
        { id: "studio-portrait", name: "Studio Portrait", category: "portrait", description: "Soft-light studio portrait." },
        { id: "market-rain", name: "Market Rain", category: "street", description: "Rain on a night market street." },
        { id: "quiet-harbor", name: "Quiet Harbor", category: "travel", description: "Boats resting in a quiet harbor." },
      ],
    };
  }
  if (/\b(shoe|sneaker|footwear)\b/.test(text)) {
    return {
      kind: "shoe",
      brandName: "Stride Market",
      tagline: "Shoes for daily miles.",
      itemNoun: "product",
      items: [
        { id: "stride-one", name: "Stride One", category: "trainer", priceUsd: 89, description: "Everyday trainer." },
        { id: "court-low", name: "Court Low", category: "court", priceUsd: 74, description: "Low-top court shoe." },
        { id: "trail-peak", name: "Trail Peak", category: "trail", priceUsd: 119, description: "Trail runner." },
        { id: "night-runner", name: "Night Runner", category: "run", priceUsd: 99, description: "Lightweight night-run shoe." },
      ],
    };
  }
  return {
    kind: "generic",
    brandName: "Northline Studio",
    tagline: "A custom site built for this request.",
    itemNoun: "item",
    items: [
      { id: "item-one", name: "Primary Offering", category: "featured", description: "The main offering for this task." },
      { id: "item-two", name: "Second Offering", category: "standard", description: "A second listing for this task." },
      { id: "item-three", name: "Third Offering", category: "standard", description: "A third listing for this task." },
      { id: "item-four", name: "Fourth Offering", category: "extra", description: "A fourth listing for this task." },
    ],
  };
}

function designPayload(theme: MockSiteTheme) {
  return {
    brandName: theme.brandName,
    tagline: theme.tagline,
    palette: {
      ink: "#0f172a",
      accent: "#0f766e",
      background: "#f8fafc",
      card: "#ffffff",
      muted: "#475569",
    },
    stylesCss: `:root { --ink:#0f172a; --accent:#0f766e; --bg:#f8fafc; --card:#fff; --muted:#475569; }
body { margin:0; font-family: Georgia, serif; background:var(--bg); color:var(--ink); }
header { display:flex; gap:16px; align-items:center; padding:16px 24px; background:var(--ink); color:#fff; }
header img { height:40px; }
main { max-width:960px; margin:0 auto; padding:24px; }
.grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:16px; }
.card { background:var(--card); border:1px solid #e2e8f0; border-radius:16px; padding:16px; }
button, .btn { background:var(--accent); color:#fff; border:0; border-radius:999px; padding:8px 14px; cursor:pointer; }
.muted { color:var(--muted); }
form { display:grid; gap:8px; max-width:420px; }`,
    logoSvg: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" role="img" aria-label="${theme.brandName} logo">
  <rect width="240" height="64" rx="12" fill="#0f172a"/>
  <circle cx="32" cy="32" r="14" fill="#0f766e"/>
  <text x="56" y="40" font-family="Georgia, serif" font-size="20" fill="#f8fafc">${theme.brandName}</text>
</svg>`,
  };
}

function storeJs(theme: MockSiteTheme): string {
  const ecommerce = theme.kind !== "photo";
  return `window.SiteStore = (function () {
  var CART_KEY = "site-cart";
  function loadCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || "[]"); }
    catch (err) { return []; }
  }
  function saveCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
  function addItem(cart, item, quantity) {
    var next = (cart || []).map(function (row) { return { id: row.id, name: row.name, priceUsd: row.priceUsd, quantity: row.quantity }; });
    var qty = quantity == null ? 1 : quantity;
    var existing = next.find(function (row) { return row.id === item.id; });
    if (existing) existing.quantity += qty;
    else next.push({ id: item.id, name: item.name, priceUsd: item.priceUsd || 0, quantity: qty });
    return next;
  }
  function setQuantity(cart, id, quantity) {
    if (quantity <= 0) return (cart || []).filter(function (row) { return row.id !== id; });
    return (cart || []).map(function (row) {
      if (row.id === id) row.quantity = quantity;
      return row;
    });
  }
  function cartTotal(cart) {
    return (cart || []).reduce(function (sum, row) { return sum + (row.priceUsd || 0) * row.quantity; }, 0);
  }
  function checkout(cart, customer) {
    if (!cart || cart.length === 0) return { ok: false, error: "Cart is empty" };
    if (!customer || !customer.name || !customer.email) return { ok: false, error: "Name and email are required" };
    return { ok: true, orderId: "ord_" + Date.now().toString(36), totalUsd: cartTotal(cart), items: cart, customer: customer };
  }
  function filterItems(items, query, category) {
    var q = String(query || "").toLowerCase();
    return (items || []).filter(function (item) {
      var matchesQuery = !q || String(item.name).toLowerCase().indexOf(q) !== -1 || String(item.description || "").toLowerCase().indexOf(q) !== -1;
      var matchesCategory = !category || category === "all" || item.category === category;
      return matchesQuery && matchesCategory;
    });
  }
  function submitForm(fields) {
    if (!fields || !fields.name || !fields.email || !fields.message) return { ok: false, error: "Name, email, and message are required" };
    return { ok: true, confirmation: "Thanks " + fields.name + ", we received your message." };
  }
  return {
    ecommerce: ${ecommerce ? "true" : "false"},
    loadCart: loadCart,
    saveCart: saveCart,
    addItem: addItem,
    setQuantity: setQuantity,
    cartTotal: cartTotal,
    checkout: checkout,
    filterItems: filterItems,
    submitForm: submitForm
  };
})();
`;
}

function frontendPayload(theme: MockSiteTheme) {
  const ecommerce = theme.kind !== "photo";
  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${theme.brandName}</title>
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <header>
    <img src="./logo.svg" alt="${theme.brandName} logo">
    <div>
      <strong>${theme.brandName}</strong>
      <div>${theme.tagline}</div>
    </div>
    ${ecommerce ? '<div>Cart (<span data-cart-count>0</span>)</div>' : ""}
  </header>
  <main>
    <h1>${theme.brandName}</h1>
    <p class="muted">${theme.tagline}</p>
    <label>Search <input id="search-input" type="search" placeholder="Filter ${theme.itemNoun}s"></label>
    <div id="filters"></div>
    <section id="item-grid" class="grid" data-listings></section>
    ${
      ecommerce
        ? `<section>
      <h2>Cart and checkout</h2>
      <div id="cart-root" data-cart></div>
      <form id="checkout-form" data-checkout>
        <label>Name <input name="name" required></label>
        <label>Email <input name="email" type="email" required></label>
        <button type="submit">Place order</button>
      </form>
      <p id="checkout-result" role="status"></p>
    </section>`
        : ""
    }
    <section>
      <h2>Contact</h2>
      <form id="contact-form">
        <label>Name <input name="name" required></label>
        <label>Email <input name="email" type="email" required></label>
        <label>Message <textarea name="message" required></textarea></label>
        <button type="submit">Send message</button>
      </form>
      <p id="contact-result" role="status"></p>
    </section>
  </main>
  <script src="./store.js"></script>
  <script src="./app.js"></script>
</body>
</html>`;

  const appJs = `document.addEventListener("DOMContentLoaded", function () {
  var state = { items: [], query: "", category: "all" };

  function renderItems() {
    var grid = document.getElementById("item-grid");
    if (!grid) return;
    var items = window.SiteStore.filterItems(state.items, state.query, state.category);
    grid.innerHTML = items.map(function (item) {
      var price = item.priceUsd != null ? "<p>$" + Number(item.priceUsd).toFixed(2) + "</p>" : "";
      var action = window.SiteStore.ecommerce
        ? '<button data-add="' + item.id + '">Add to cart</button>'
        : "";
      return '<article class="card" data-item-id="' + item.id + '"><h3>' + item.name + '</h3><p class="muted">' + (item.description || "") + "</p>" + price + action + "</article>";
    }).join("");
    grid.querySelectorAll("[data-add]").forEach(function (button) {
      button.addEventListener("click", function () {
        var item = state.items.find(function (row) { return row.id === button.getAttribute("data-add"); });
        if (!item) return;
        window.SiteStore.saveCart(window.SiteStore.addItem(window.SiteStore.loadCart(), item, 1));
        renderCart();
      });
    });
  }

  function renderCart() {
    var countNode = document.querySelector("[data-cart-count]");
    var cart = window.SiteStore.loadCart();
    if (countNode) countNode.textContent = String(cart.reduce(function (sum, row) { return sum + row.quantity; }, 0));
    var root = document.getElementById("cart-root");
    if (!root) return;
    if (cart.length === 0) {
      root.innerHTML = "<p>Your cart is empty.</p>";
      return;
    }
    root.innerHTML = cart.map(function (row) {
      return "<div>" + row.name + " x " + row.quantity + ' <button data-remove="' + row.id + '">Remove</button></div>';
    }).join("") + "<p>Total: $" + window.SiteStore.cartTotal(cart).toFixed(2) + "</p>";
    root.querySelectorAll("[data-remove]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.SiteStore.saveCart(window.SiteStore.setQuantity(window.SiteStore.loadCart(), button.getAttribute("data-remove"), 0));
        renderCart();
      });
    });
  }

  fetch("./data.json").then(function (response) { return response.json(); }).then(function (data) {
    state.items = data.items || [];
    var filters = document.getElementById("filters");
    var categories = ["all"].concat(Array.from(new Set(state.items.map(function (item) { return item.category; }).filter(Boolean))));
    if (filters) {
      filters.innerHTML = categories.map(function (category) {
        return '<button data-filter="' + category + '">' + category + "</button>";
      }).join("");
      filters.querySelectorAll("[data-filter]").forEach(function (button) {
        button.addEventListener("click", function () {
          state.category = button.getAttribute("data-filter") || "all";
          renderItems();
        });
      });
    }
    renderItems();
    renderCart();
  });

  var search = document.getElementById("search-input");
  if (search) {
    search.addEventListener("input", function () {
      state.query = search.value;
      renderItems();
    });
  }

  var checkout = document.getElementById("checkout-form");
  if (checkout) {
    checkout.addEventListener("submit", function (event) {
      event.preventDefault();
      var result = window.SiteStore.checkout(window.SiteStore.loadCart(), {
        name: checkout.name.value.trim(),
        email: checkout.email.value.trim()
      });
      var node = document.getElementById("checkout-result");
      if (!result.ok) {
        node.textContent = result.error;
        return;
      }
      window.SiteStore.saveCart([]);
      node.textContent = "Order " + result.orderId + " placed. Confirmation total $" + result.totalUsd.toFixed(2);
      renderCart();
    });
  }

  var contact = document.getElementById("contact-form");
  if (contact) {
    contact.addEventListener("submit", function (event) {
      event.preventDefault();
      var outcome = window.SiteStore.submitForm({
        name: contact.name.value.trim(),
        email: contact.email.value.trim(),
        message: contact.message.value.trim()
      });
      document.getElementById("contact-result").textContent = outcome.ok ? outcome.confirmation : outcome.error;
    });
  }
});
`;

  return { indexHtml, appJs };
}

function testingAgentResponse(user: string): unknown {
  const parsed = parseUser(user);
  const criteria = Array.isArray(parsed.acceptanceCriteria)
    ? parsed.acceptanceCriteria.filter((item): item is string => typeof item === "string")
    : [];
  const files = Array.isArray(parsed.files) ? parsed.files : [];
  const corpus = files
    .map((file) => {
      if (!file || typeof file !== "object") return "";
      const row = file as { path?: unknown; content?: unknown };
      return `${typeof row.path === "string" ? row.path : ""}\n${typeof row.content === "string" ? row.content : ""}`;
    })
    .join("\n")
    .toLowerCase();

  return {
    criteria: criteria.map((criterion) => {
      const terms = criterion
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .split(/\s+/)
        .filter((word) => word.length >= 3);
      const matched = terms.filter((term) => corpus.includes(term));
      const ok = corpus.trim().length > 0 && (terms.length === 0 || matched.length > 0);
      return {
        criterion,
        ok,
        detail: ok
          ? `Mock Testing Agent matched delivered files for: ${criterion}`
          : `Mock Testing Agent found no matching evidence for: ${criterion}`,
      };
    }),
  };
}

export function siteLlmResponse(system: string, user: string, plan: unknown): unknown {
  if (system.includes("AgentTrust Orchestrator")) return plan;
  if (system === TESTING_AGENT_VERIFY_SYSTEM_PROMPT || system.includes("AgentTrust Testing Agent")) {
    return testingAgentResponse(user);
  }
  const theme = themeForPrompt(user);
  if (system === DESIGN_AGENT_SYSTEM_PROMPT || system.includes("AgentTrust Design Agent")) {
    return designPayload(theme);
  }
  if (system === BACKEND_AGENT_SYSTEM_PROMPT || system.includes("AgentTrust Backend Agent")) {
    return {
      data: {
        title: theme.brandName,
        tagline: theme.tagline,
        items: theme.items,
      },
      storeJs: storeJs(theme),
    };
  }
  if (system === FRONTEND_AGENT_SYSTEM_PROMPT || system.includes("AgentTrust Frontend Agent")) {
    return frontendPayload(theme);
  }
  throw new Error(`Unexpected LLM system prompt in tests: ${system.slice(0, 80)}`);
}

export function createDispatchingLlm(plan: unknown): LlmClient {
  return {
    async completeJson(system: string, user: string) {
      return siteLlmResponse(system, user, plan);
    },
  };
}
