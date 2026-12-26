import assert from "node:assert/strict";
import fs from "fs";
import { describe, it } from "node:test";
import { runBackendAgent } from "../src/agents/backend-agent";
import { runFrontendAgent } from "../src/agents/frontend";
import { verifyGeneratedSiteOnDisk } from "../src/agents/testing";
import { taskOutputDir } from "../src/paths";
import { taskStore } from "../src/store/memory";
import { installMocks, seedTask } from "./helpers";

describe("Testing Agent verification", () => {
  it("passes only when generated files exist and match the task criteria", async () => {
    installMocks();
    taskStore.resetForTests();
    const taskId = "task_verify-ok";
    seedTask(taskId);
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);

    const report = verifyGeneratedSiteOnDisk(taskId);
    assert.equal(report.passed, true);
    assert.ok(fs.existsSync(`${taskOutputDir(taskId)}/test-report.json`));
    assert.ok(report.checks.some((check) => check.name === "file:index.html" && check.ok));
    assert.ok(report.criteria.length > 0);
    assert.equal(report.criteria.every((item) => item.ok), true);
  });

  it("fails when a required deliverable file is missing", async () => {
    installMocks();
    const taskId = "task_verify-missing";
    seedTask(taskId);
    await runBackendAgent(taskId);
    await runFrontendAgent(taskId);
    fs.unlinkSync(`${taskOutputDir(taskId)}/index.html`);

    const report = verifyGeneratedSiteOnDisk(taskId);
    assert.equal(report.passed, false);
    assert.ok(report.checks.some((check) => check.name === "file:index.html" && !check.ok));
  });
});
