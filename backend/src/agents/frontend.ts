import type { Deliverable } from "../../../shared/types";
import { writeTaskFile } from "../paths";
import { runDesignAgent } from "./design";
import { recordMessage } from "./messages";

const STORE_CSS = `* { box-sizing: border-box; }
body { margin: 0; font-family: Georgia, "Times New Roman", serif; }
.brand-bar { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; }
.brand-bar img { height: 40px; }
.brand-bar nav a { color: white; margin-left: 16px; text-decoration: none; }
main { max-width: 1080px; margin: 0 auto; padding: 24px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
.card { background: var(--brand-card); border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; }
.card img { width: 100%; height: 140px; object-fit: contain; }
.btn-primary, button { border: 0; border-radius: 999px; padding: 10px 16px; cursor: pointer; }
.cart-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #e2e8f0; }
form { display: grid; gap: 12px; max-width: 420px; }
input, textarea { padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
.muted { color: var(--brand-muted); }
`;

const CART_JS = `const CART_KEY = "stride-market-cart";

function loadCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || "[]"); }
  catch { return []; }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCartCount();
}

function renderCartCount() {
  var count = loadCart().reduce(function (sum, item) { return sum + item.quantity; }, 0);
  document.querySelectorAll("[data-cart-count]").forEach(function (node) {
    node.textContent = String(count);
  });
}

function addToCart(productId) {
  var product = (window.SHOE_CATALOG || []).find(function (item) { return item.id === productId; });
  if (!product) return;
  saveCart(window.ShoeCart.addItem(loadCart(), product, 1));
}

function renderListings() {
  var root = document.getElementById("product-grid");
  if (!root) return;
  root.innerHTML = (window.SHOE_CATALOG || []).map(function (product) {
    return '<article class="card" data-product-id="' + product.id + '">' +
      '<img src="' + product.image + '" alt="' + product.name + '">' +
      "<h3>" + product.name + "</h3>" +
      '<p class="muted">' + product.description + "</p>" +
      "<p>$" + product.priceUsd.toFixed(2) + "</p>" +
      '<button class="btn-primary" data-add="' + product.id + '">Add to cart</button>' +
      "</article>";
  }).join("");
  root.querySelectorAll("[data-add]").forEach(function (button) {
    button.addEventListener("click", function () {
      addToCart(button.getAttribute("data-add"));
    });
  });
}

function renderCartPage() {
  var root = document.getElementById("cart-root");
  if (!root) return;
  var cart = loadCart();
  if (cart.length === 0) {
    root.innerHTML = "<p>Your cart is empty.</p>";
    return;
  }
  root.innerHTML = cart.map(function (item) {
    return '<div class="cart-row"><span>' + item.name + " × " + item.quantity +
      "</span><span>$" + (item.priceUsd * item.quantity).toFixed(2) +
      '</span><button data-remove="' + item.id + '">Remove</button></div>';
  }).join("") + "<p><strong>Total: $" + window.ShoeCart.cartTotal(cart).toFixed(2) + "</strong></p>";
  root.querySelectorAll("[data-remove]").forEach(function (button) {
    button.addEventListener("click", function () {
      saveCart(window.ShoeCart.removeItem(loadCart(), button.getAttribute("data-remove")));
      renderCartPage();
    });
  });
}

document.addEventListener("DOMContentLoaded", function () {
  renderCartCount();
  renderListings();
  renderCartPage();
});
`;

const CHECKOUT_JS = `document.addEventListener("DOMContentLoaded", function () {
  var form = document.getElementById("checkout-form");
  var result = document.getElementById("checkout-result");
  var summary = document.getElementById("checkout-summary");
  if (!form) return;
  var cart = JSON.parse(localStorage.getItem("stride-market-cart") || "[]");
  if (summary) {
    summary.textContent = cart.length
      ? "Total: $" + window.ShoeCart.cartTotal(cart).toFixed(2)
      : "Your cart is empty.";
  }
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var customer = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      address: form.address.value.trim()
    };
    var outcome = window.ShoeCart.checkout(cart, customer);
    if (!outcome.ok) {
      result.textContent = outcome.error;
      return;
    }
    localStorage.setItem("stride-market-cart", "[]");
    result.textContent = "Order " + outcome.orderId + " placed. Total $" + outcome.totalUsd.toFixed(2);
    form.reset();
  });
});
`;

function pageShell(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Stride Market</title>
  <link rel="stylesheet" href="css/brand.css">
  <link rel="stylesheet" href="css/store.css">
</head>
<body>
  <header class="brand-bar">
    <img src="assets/logo.svg" alt="Stride Market logo">
    <nav>
      <a href="index.html">Shop</a>
      <a href="cart.html">Cart (<span data-cart-count>0</span>)</a>
      <a href="checkout.html">Checkout</a>
    </nav>
  </header>
  <main>
    ${body}
  </main>
  <script src="js/catalog.js"></script>
  <script src="js/cart-core.js"></script>
  <script src="js/cart.js"></script>
  <script src="js/checkout.js"></script>
</body>
</html>
`;
}

export async function runFrontendAgent(taskId: string): Promise<Deliverable> {
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "frontend_agent",
    action: "execute_task",
    requirements: { description: "Build the shoe storefront, cart, and checkout pages" },
    status: "running",
  });

  recordMessage({
    taskId,
    fromAgent: "frontend_agent",
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy: "frontend_agent",
      need: "logo, brand, and styling assets",
    },
    status: "requested",
    summary: "Frontend Agent is hiring Design Agent before building the storefront.",
  });

  await runDesignAgent(taskId, "frontend_agent");

  writeTaskFile(taskId, "css/store.css", STORE_CSS);
  writeTaskFile(taskId, "js/cart.js", CART_JS);
  writeTaskFile(taskId, "js/checkout.js", CHECKOUT_JS);
  writeTaskFile(
    taskId,
    "index.html",
    pageShell(
      "Shop",
      `<h1>Stride Market</h1>
    <p class="muted">Product listings with a working cart and checkout.</p>
    <section id="product-grid" class="grid" data-product-listings></section>`
    )
  );
  writeTaskFile(
    taskId,
    "cart.html",
    pageShell("Cart", `<h1>Shopping cart</h1><section id="cart-root" data-cart></section><p><a href="checkout.html">Proceed to checkout</a></p>`)
  );
  writeTaskFile(
    taskId,
    "checkout.html",
    pageShell(
      "Checkout",
      `<h1>Checkout</h1>
    <p id="checkout-summary"></p>
    <form id="checkout-form" data-checkout>
      <label>Name <input name="name" required></label>
      <label>Email <input name="email" type="email" required></label>
      <label>Address <textarea name="address" required></textarea></label>
      <button class="btn-primary" type="submit">Place order</button>
    </form>
    <p id="checkout-result" role="status"></p>`
    )
  );

  const deliverable: Deliverable = {
    type: "website",
    location: `generated/${taskId}/index.html`,
    previewUrl: `/preview/${taskId}/`,
    summary: "Frontend Agent wrote a working shoe store after subcontracting Design Agent.",
    verified: false,
  };

  recordMessage({
    taskId,
    fromAgent: "frontend_agent",
    toAgent: "orchestrator",
    action: "deliverable_ready",
    status: "completed",
    deliverable,
    summary: deliverable.summary,
    evidence: [
      `generated/${taskId}/index.html`,
      `generated/${taskId}/cart.html`,
      `generated/${taskId}/checkout.html`,
    ],
  });

  return deliverable;
}
