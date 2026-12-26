import { createServer } from "node:http";
import handler from "../api/index.ts";


const server = createServer((req, res) => {
  void handler(req, res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

async function check(path) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`);
  const text = await response.text();
  const type = response.headers.get("content-type") || "";
  console.log(path, response.status, type, text.slice(0, 160));
  if (response.status !== 200 || !type.includes("application/json")) {
    throw new Error(`${path} did not return JSON`);
  }
  JSON.parse(text);
}

try {
  await check("/api/health");
  await check("/api/agents");
  const rewritten = await fetch(`http://127.0.0.1:${port}/api/index`, {
    headers: { "x-forwarded-uri": "/api/health" },
  });
  const body = await rewritten.json();
  if (!body.ok) throw new Error("rewritten health failed");
  console.log("serverless handler ok");
} finally {
  server.close();
}
