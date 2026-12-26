import type { Deliverable } from "../../../shared/types";
import { writeTaskFile } from "../paths";
import { recordMessage } from "./messages";

export const CATALOG = [
  { id: "stride-one", name: "Stride One", priceUsd: 89, image: "assets/products/stride-one.svg", description: "Everyday trainer with a cushioned sole." },
  { id: "court-low", name: "Court Low", priceUsd: 74, image: "assets/products/court-low.svg", description: "Low-top court shoe for city walking." },
  { id: "trail-peak", name: "Trail Peak", priceUsd: 119, image: "assets/products/trail-peak.svg", description: "Trail runner with a grippy outsole." },
  { id: "night-runner", name: "Night Runner", priceUsd: 99, image: "assets/products/night-runner.svg", description: "Lightweight night-run shoe." },
  { id: "cloud-knit", name: "Cloud Knit", priceUsd: 109, image: "assets/products/cloud-knit.svg", description: "Knit upper with a soft ride." },
  { id: "harbor-boot", name: "Harbor Boot", priceUsd: 129, image: "assets/products/harbor-boot.svg", description: "Water-resistant boot for wet streets." },
];

const CART_CORE = `(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ShoeCart = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function clone(cart) {
    return cart.map(function (item) {
      return { id: item.id, name: item.name, priceUsd: item.priceUsd, quantity: item.quantity };
    });
  }

  function addItem(cart, product, quantity) {
    var qty = quantity == null ? 1 : quantity;
    if (!product || !product.id) throw new Error("product is required");
    if (qty <= 0) throw new Error("quantity must be positive");
    var next = clone(cart || []);
    var existing = next.find(function (item) { return item.id === product.id; });
    if (existing) existing.quantity += qty;
    else next.push({ id: product.id, name: product.name, priceUsd: product.priceUsd, quantity: qty });
    return next;
  }

  function setQuantity(cart, productId, quantity) {
    var next = clone(cart || []);
    if (quantity <= 0) return next.filter(function (item) { return item.id !== productId; });
    return next.map(function (item) {
      if (item.id === productId) item.quantity = quantity;
      return item;
    });
  }

  function removeItem(cart, productId) {
    return clone(cart || []).filter(function (item) { return item.id !== productId; });
  }

  function cartTotal(cart) {
    return (cart || []).reduce(function (sum, item) {
      return sum + item.priceUsd * item.quantity;
    }, 0);
  }

  function checkout(cart, customer) {
    if (!cart || cart.length === 0) {
      return { ok: false, error: "Cart is empty" };
    }
    if (!customer || !customer.name || !customer.email || !customer.address) {
      return { ok: false, error: "Name, email, and address are required" };
    }
    if (String(customer.email).indexOf("@") === -1) {
      return { ok: false, error: "Email is invalid" };
    }
    return {
      ok: true,
      orderId: "ord_" + Date.now().toString(36),
      totalUsd: cartTotal(cart),
      items: clone(cart),
      customer: {
        name: customer.name,
        email: customer.email,
        address: customer.address
      }
    };
  }

  return {
    addItem: addItem,
    setQuantity: setQuantity,
    removeItem: removeItem,
    cartTotal: cartTotal,
    checkout: checkout
  };
});
`;

export async function runBackendAgent(taskId: string): Promise<Deliverable> {
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "backend_agent",
    action: "execute_task",
    requirements: { description: "Write catalog data and cart/checkout logic" },
    status: "running",
  });

  writeTaskFile(taskId, "data/catalog.json", JSON.stringify({ products: CATALOG }, null, 2));
  writeTaskFile(taskId, "js/cart-core.js", CART_CORE);
  writeTaskFile(
    taskId,
    "js/catalog.js",
    `window.SHOE_CATALOG = ${JSON.stringify(CATALOG, null, 2)};\n`
  );

  const deliverable: Deliverable = {
    type: "api",
    location: `generated/${taskId}/js/cart-core.js`,
    summary: "Backend Agent wrote catalog data and working cart/checkout logic to disk.",
    verified: false,
  };

  recordMessage({
    taskId,
    fromAgent: "backend_agent",
    toAgent: "orchestrator",
    action: "deliverable_ready",
    status: "completed",
    deliverable,
    summary: deliverable.summary,
    evidence: [
      `generated/${taskId}/data/catalog.json`,
      `generated/${taskId}/js/cart-core.js`,
      `generated/${taskId}/js/catalog.js`,
    ],
  });

  return deliverable;
}
