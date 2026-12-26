import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { runBackendAgent } from "../src/agents/backend-agent";
import { runFrontendAgent } from "../src/agents/frontend";
import { TaskStatus } from "../../shared/types";
import { resolveSafeTaskPath } from "../src/paths";
import { CLIENT, installMocks, seedTask, startTestServer } from "./helpers";

describe("GET /preview/:taskId", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  const taskId = "task_preview-safe";

  before(async () => {
    installMocks();
    server = await startTestServer();
    seedTask(taskId, {
      clientWallet: CLIENT,
      description: "preview coffee shop",
      status: TaskStatus.Submitted,
      selectedAgents: ["frontend_agent"],
      acceptanceCriteria: "preview",
    });
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);
  });

  after(async () => {
    await server.close();
  });

  it("serves the generated index.html", async () => {
    const response = await fetch(`${server.baseUrl}/preview/${taskId}/`);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /text\/html/);
    assert.match(response.headers.get("content-security-policy") || "", /sandbox/);
    assert.equal((response.headers.get("content-security-policy") || "").includes("allow-same-origin"), false);
    assert.match(html, /logo\.svg/);
    assert.match(html, /styles\.css/);
  });

  it("does not serve internal task logs", async () => {
    const response = await fetch(`${server.baseUrl}/preview/${taskId}/messages.json`);
    const text = await response.text();
    assert.equal(response.status, 404);
    assert.equal(text.includes("fromAgent"), false);
  });

  it("serves CSS with the correct content type", async () => {
    const response = await fetch(`${server.baseUrl}/preview/${taskId}/styles.css`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /text\/css/);
  });

  it("rejects path traversal", async () => {
    assert.throws(() => resolveSafeTaskPath(taskId, "../package.json"), /Path traversal/);
    assert.throws(() => resolveSafeTaskPath(taskId, "..\\package.json"), /Path traversal/);

    const response = await fetch(
      `${server.baseUrl}/preview/${taskId}/%2e%2e/%2e%2e/package.json`
    );
    const text = await response.text();
    assert.notEqual(response.status, 200);
    assert.equal(text.includes("agenttrust-backend"), false);
  });
});
