import fs from "fs";
import path from "path";
import { createRequire } from "module";
import type { Deliverable } from "../../../shared/types";
import { getPublicBaseUrl } from "../config";
import { resolveSafeTaskPath, taskOutputDir, writeTaskFile } from "../paths";
import { recordMessage } from "./messages";

const require = createRequire(__filename);

const REQUIRED_FILES = [
  "index.html",
  "cart.html",
  "checkout.html",
  "css/brand.css",
  "css/store.css",
  "js/catalog.js",
  "js/cart-core.js",
  "js/cart.js",
  "js/checkout.js",
  "data/catalog.json",
  "assets/logo.svg",
  "brand.json",
];

export interface VerificationCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface VerificationReport {
  taskId: string;
  passed: boolean;
  checks: VerificationCheck[];
  verifiedAt: string;
}

function check(name: string, ok: boolean, detail: string): VerificationCheck {
  return { name, ok, detail };
}

export function verifyShoeStoreOnDisk(taskId: string): VerificationReport {
  const checks: VerificationCheck[] = [];
  const root = taskOutputDir(taskId);

  for (const relative of REQUIRED_FILES) {
    const filePath = resolveSafeTaskPath(taskId, relative);
    const exists = fs.existsSync(filePath) && fs.statSync(filePath).isFile();
    checks.push(
      check(
        `file:${relative}`,
        exists,
        exists ? `${relative} exists on disk` : `${relative} is missing`
      )
    );
  }

  const indexPath = path.join(root, "index.html");
  const checkoutPath = path.join(root, "checkout.html");
  const cartPath = path.join(root, "cart.html");
  const catalogPath = path.join(root, "data/catalog.json");

  if (fs.existsSync(indexPath)) {
    const html = fs.readFileSync(indexPath, "utf8");
    checks.push(check("listings-markup", html.includes("data-product-listings"), "index.html has product listings"));
    checks.push(check("logo-markup", html.includes("assets/logo.svg"), "index.html references the Design Agent logo"));
  }
  if (fs.existsSync(cartPath)) {
    const html = fs.readFileSync(cartPath, "utf8");
    checks.push(check("cart-markup", html.includes("data-cart"), "cart.html has a cart root"));
  }
  if (fs.existsSync(checkoutPath)) {
    const html = fs.readFileSync(checkoutPath, "utf8");
    checks.push(check("checkout-markup", html.includes("data-checkout"), "checkout.html has a checkout form"));
  }

  if (fs.existsSync(catalogPath)) {
    const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8")) as {
      products?: Array<{ id: string; name: string; priceUsd: number }>;
    };
    const products = catalog.products || [];
    checks.push(check("catalog-count", products.length >= 6, `catalog has ${products.length} products`));
  }

  const cartCorePath = path.join(root, "js/cart-core.js");
  if (fs.existsSync(cartCorePath)) {
    try {
      const resolved = require.resolve(cartCorePath);
      delete require.cache[resolved];
      const ShoeCart = require(cartCorePath) as {
        addItem: (cart: unknown[], product: { id: string; name: string; priceUsd: number }, qty?: number) => Array<{ id: string; quantity: number; priceUsd: number }>;
        cartTotal: (cart: Array<{ priceUsd: number; quantity: number }>) => number;
        checkout: (
          cart: unknown[],
          customer: { name: string; email: string; address: string }
        ) => { ok: boolean; totalUsd?: number; error?: string };
        removeItem: (cart: unknown[], id: string) => unknown[];
      };

      const product = { id: "stride-one", name: "Stride One", priceUsd: 89 };
      let cart = ShoeCart.addItem([], product, 1);
      cart = ShoeCart.addItem(cart, product, 2);
      const total = ShoeCart.cartTotal(cart);
      checks.push(check("cart-add", cart[0]?.quantity === 3, `cart quantity is ${cart[0]?.quantity}`));
      checks.push(check("cart-total", total === 267, `cart total is ${total}`));

      const emptyCheckout = ShoeCart.checkout([], {
        name: "Ada",
        email: "ada@example.com",
        address: "1 Demo Street",
      });
      checks.push(check("checkout-empty", emptyCheckout.ok === false, "empty cart cannot checkout"));

      const paid = ShoeCart.checkout(cart, {
        name: "Ada",
        email: "ada@example.com",
        address: "1 Demo Street",
      });
      checks.push(
        check("checkout-success", paid.ok === true && paid.totalUsd === 267, `checkout result ${JSON.stringify(paid)}`)
      );

      const removed = ShoeCart.removeItem(cart, "stride-one");
      checks.push(check("cart-remove", removed.length === 0, "removeItem clears the product"));
    } catch (error) {
      checks.push(
        check(
          "cart-runtime",
          false,
          error instanceof Error ? error.message : "cart-core.js failed to execute"
        )
      );
    }
  }

  const report: VerificationReport = {
    taskId,
    passed: checks.every((item) => item.ok),
    checks,
    verifiedAt: new Date().toISOString(),
  };
  writeTaskFile(taskId, "test-report.json", JSON.stringify(report, null, 2));
  return report;
}

export async function runTestingAgent(taskId: string): Promise<{
  deliverable: Deliverable;
  report: VerificationReport;
}> {
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "testing_agent",
    action: "execute_task",
    requirements: { description: "Verify generated files exist and cart/checkout work" },
    status: "running",
  });

  const report = verifyShoeStoreOnDisk(taskId);
  const deliverable: Deliverable = {
    type: "test-report",
    location: `generated/${taskId}/test-report.json`,
    previewUrl: `${getPublicBaseUrl()}/preview/${taskId}/`,
    summary: report.passed
      ? "Testing Agent verified that the shoe store files exist and cart/checkout work."
      : "Testing Agent found missing files or broken cart/checkout behavior.",
    verified: report.passed,
  };

  recordMessage({
    taskId,
    fromAgent: "testing_agent",
    toAgent: "orchestrator",
    action: "verification_complete",
    status: report.passed ? "completed" : "failed",
    deliverable,
    summary: deliverable.summary,
    evidence: report.checks.map((item) => `${item.name}:${item.ok ? "pass" : "fail"}`),
  });

  return { deliverable, report };
}
