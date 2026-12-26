import assert from "node:assert/strict";
import fs from "fs";
import { describe, it } from "node:test";
import { runBackendAgent } from "../src/agents/backend-agent";
import { runFrontendAgent } from "../src/agents/frontend";
import { verifyShoeStoreOnDisk } from "../src/agents/testing";
import { taskOutputDir } from "../src/paths";
import { taskStore } from "../src/store/memory";

describe("Testing Agent verification", () => {
  it("passes only when generated files exist and cart/checkout work", async () => {
    taskStore.resetForTests();
    const taskId = "task_verify-ok";
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);

    const report = verifyShoeStoreOnDisk(taskId);
    assert.equal(report.passed, true);
    assert.ok(fs.existsSync(`${taskOutputDir(taskId)}/test-report.json`));
    assert.ok(report.checks.some((check) => check.name === "checkout-success" && check.ok));
  });

  it("fails when a required deliverable file is missing", async () => {
    const taskId = "task_verify-missing";
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);
    fs.unlinkSync(`${taskOutputDir(taskId)}/checkout.html`);

    const report = verifyShoeStoreOnDisk(taskId);
    assert.equal(report.passed, false);
    assert.ok(report.checks.some((check) => check.name === "file:checkout.html" && !check.ok));
  });
});
