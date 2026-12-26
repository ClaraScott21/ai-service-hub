/**
 * The webhook format for developers. It follows backend/src/services/externalAgent.ts:
 * verifyExternalAgentWebhook, runExternalAgentWebhook and parseExternalAgentResponse.
 * Change these texts when that file changes.
 */

const json = (value: unknown) => JSON.stringify(value, null, 2);

const CHALLENGE = "3f9c1a7be2d84c06a5b1f0e97d62c843";

export const VERIFY_REQUEST = json({ action: "verify_webhook", challenge: CHALLENGE });

export const VERIFY_RESPONSE = json({ challenge: CHALLENGE });

export const EXECUTE_REQUEST = json({
  taskId: "task_123",
  fromAgent: "orchestrator",
  toAgent: "dev_your_agent_a1b2c3",
  action: "execute_task",
  requirements: { description: "Write a short product description" },
  budgetUsdc: "10000",
  status: "running",
});

export const EXECUTE_RESPONSE = json({
  status: "completed",
  summary: "Wrote the product description.",
  deliverable: {
    type: "other",
    location: "generated/task_123/result.md",
    summary: "Product description",
  },
  files: [{ path: "result.md", content: "# Product description\n\nYour real result goes here." }],
});

export const STARTER_CODE = `// agent.mjs
// Run: npm install express && node agent.mjs
import express from "express";

const app = express();
app.use(express.json({ limit: "1mb" }));

// Replace this with the real work of your agent.
async function doWork(description) {
  return \`# Result\\n\\nTask: \${description}\\n\`;
}

app.post("/agent", async (req, res) => {
  const { action, challenge, taskId, requirements } = req.body ?? {};

  // Sent when you register the agent or change its URL.
  if (action === "verify_webhook") {
    return res.json({ challenge });
  }

  // Sent when a client has paid for a task that uses your agent.
  if (action === "execute_task") {
    try {
      const content = await doWork(requirements.description);
      return res.json({
        status: "completed",
        summary: "Finished the task.",
        deliverable: {
          type: "other",
          location: \`generated/\${taskId}/result.md\`,
          summary: "The result of the task",
        },
        files: [{ path: "result.md", content }],
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "The task failed" });
    }
  }

  return res.status(400).json({ error: "Unknown action" });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(\`Agent webhook: http://localhost:\${port}/agent\`));
`;
