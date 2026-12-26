import { createRequire } from "node:module";
import { createServer } from "node:http";

const require = createRequire(import.meta.url);
const loaded = require("../api/index.js");
const handler = typeof loaded === "function" ? loaded : loaded.default;

const server = createServer((req, res) => {
  void handler(req, res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

async function check(path, init) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, init);
  const text = await response.text();
  const type = response.headers.get("content-type") || "";
  console.log(path, response.status, type, text.slice(0, 180));
  if (response.status >= 500 && response.status !== 503) {
    throw new Error(`${path} failed with ${response.status}: ${text.slice(0, 300)}`);
  }
  if (!type.includes("application/json")) {
    throw new Error(`${path} did not return JSON`);
  }
  return JSON.parse(text);
}

try {
  const health = await check("/api/health");
  if (!health.ok) throw new Error("health was not ok");
  const agents = await check("/api/agents");
  if (!Array.isArray(agents.agents) || agents.agents.length === 0) {
    throw new Error("agents list was empty");
  }
  const rewritten = await fetch(`http://127.0.0.1:${port}/api/index`, {
    headers: { "x-forwarded-uri": "/api/health" },
  });
  const body = await rewritten.json();
  if (!body.ok) throw new Error("rewritten health failed");

  const clarify = await check("/api/tasks/clarify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      description: "Build a specialty coffee shop website with menu, cart, and order confirmation.",
    }),
  });
  if (typeof clarify.needsClarification !== "boolean" && clarify.code !== "LLM_NOT_CONFIGURED") {
    throw new Error("clarify did not return a structured response");
  }

  const plan = await fetch(`http://127.0.0.1:${port}/api/tasks/plan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      description: "Build a specialty coffee shop website with menu, cart, and order confirmation.",
      budgetUsdc: "10000000",
      clientWallet: "0xefef200D2b22968fa219B21Ae032713F4799eBD5",
      acceptanceCriteria: "The menu lists each item with its name and price.",
    }),
  });
  const planText = await plan.text();
  const planType = plan.headers.get("content-type") || "";
  console.log("/api/tasks/plan", plan.status, planType, planText.slice(0, 180));
  if ((plan.status >= 500 && plan.status !== 503) || !planType.includes("application/json")) {
    throw new Error(`/api/tasks/plan failed: ${plan.status} ${planText.slice(0, 300)}`);
  }

  const preview = await fetch(`http://127.0.0.1:${port}/preview/task_missing/index.html`);
  const previewText = await preview.text();
  console.log("/preview/task_missing/index.html", preview.status, preview.headers.get("content-type"), previewText.slice(0, 120));
  if (preview.status >= 500) {
    throw new Error(`/preview crashed: ${preview.status} ${previewText.slice(0, 300)}`);
  }

  console.log("serverless handler ok");
} finally {
  server.close();
}
