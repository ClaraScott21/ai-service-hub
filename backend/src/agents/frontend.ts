import type { Deliverable } from "../../../shared/types";
import { HttpError } from "../errors";
import { writeTaskFile } from "../paths";
import { labelTestAi } from "../services/test-ai-label";
import { runDesignAgent } from "./design";
import { completeValidatedJson } from "./llm-retry";
import { recordAgentFailure, recordMessage } from "./messages";
import {
  SITE_FILES,
  asObject,
  assertJsSyntax,
  assertNoExternalNetworkDeps,
  extractLocalAssetRefs,
  invalidLlmOutput,
  readTaskText,
  requireNonEmptyString,
  requireTask,
  sanitizeHtml,
  taskBrief,
} from "./site-validate";

export const FRONTEND_AGENT_SYSTEM_PROMPT = `You are the AgentTrust Frontend Agent.
Build a complete, polished, self-contained interactive website for the client's actual task.
Do not default to a shoe store unless the client asked for shoes.

Return JSON only with this shape:
{
  "indexHtml": "<!DOCTYPE html>...",
  "appJs": "browser JavaScript for the page"
}

Rules:
- Use only relative paths: ./styles.css, ./logo.svg, ./data.json, ./store.js, ./app.js.
- Do not load CDNs, remote fonts, or any external network URLs.
- Link ./styles.css and ./logo.svg. Load ./store.js and ./app.js with script tags.
- Fetch or read ./data.json for the domain content.
- Implement every interactive requirement in the description and acceptance criteria.
- If the task needs search or filters, implement them. If it needs a cart, implement add-to-cart, quantity, and checkout. If it needs a form, implement submit and an on-page confirmation.
- indexHtml must be a full HTML document. appJs must be valid JavaScript with real DOM event handlers.
- Do not invent a different product than the client asked for.`;

function assertHtmlDocument(html: string): void {
  if (!/<html[\s>]/i.test(html) || !/<body[\s>]/i.test(html) || !/<\/html>/i.test(html)) {
    throw invalidLlmOutput("indexHtml must be a complete HTML document");
  }
  const refs = extractLocalAssetRefs(html);
  for (const required of [SITE_FILES.styles, SITE_FILES.logo, SITE_FILES.app]) {
    if (!refs.includes(required) && !html.includes(required)) {
      throw invalidLlmOutput(`indexHtml must reference ./${required}`);
    }
  }
}

export async function runFrontendAgent(taskId: string): Promise<Deliverable> {
  const task = requireTask(taskId);

  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "frontend_agent",
    action: "execute_task",
    requirements: {
      description: task.description,
      acceptanceCriteria: task.acceptanceCriteria,
    },
    status: "running",
  });

  recordMessage({
    taskId,
    fromAgent: "frontend_agent",
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy: "frontend_agent",
      need: "custom logo, brand, and styling assets for this task",
    },
    status: "requested",
    summary: "Frontend Agent is hiring Design Agent before building the site.",
  });

  try {
    await runDesignAgent(taskId, "frontend_agent");

    const tokens = readTaskText(taskId, SITE_FILES.tokens);
    const stylesCss = readTaskText(taskId, SITE_FILES.styles);
    let dataJson = "";
    let storeJs = "";
    try {
      dataJson = readTaskText(taskId, SITE_FILES.data);
      storeJs = readTaskText(taskId, SITE_FILES.store);
    } catch {
      throw new HttpError(
        500,
        "MISSING_DELIVERABLE",
        "Frontend Agent needs Backend Agent data.json and store.js before it can build the site"
      );
    }

    const { indexHtml, appJs } = await completeValidatedJson(
      FRONTEND_AGENT_SYSTEM_PROMPT,
      JSON.stringify(
        {
          ...taskBrief(task),
          designTokens: JSON.parse(tokens),
          stylesCss,
          data: JSON.parse(dataJson),
          storeJs,
          requiredRelativeAssets: [
            `./${SITE_FILES.styles}`,
            `./${SITE_FILES.logo}`,
            `./${SITE_FILES.data}`,
            `./${SITE_FILES.store}`,
            `./${SITE_FILES.app}`,
          ],
        },
        null,
        2
      ),
      (raw) => {
        const output = asObject(raw, "Frontend Agent output");
        const nextHtml = sanitizeHtml(requireNonEmptyString(output.indexHtml, "indexHtml"));
        const nextJs = requireNonEmptyString(output.appJs, "appJs");

        assertHtmlDocument(nextHtml);
        assertJsSyntax(nextJs, SITE_FILES.app);
        assertNoExternalNetworkDeps(nextHtml, SITE_FILES.index);
        assertNoExternalNetworkDeps(nextJs, SITE_FILES.app);
        return { indexHtml: nextHtml, appJs: nextJs };
      }
    );

    writeTaskFile(taskId, SITE_FILES.index, indexHtml.trim() + "\n");
    writeTaskFile(taskId, SITE_FILES.app, appJs.trim() + "\n");

    const deliverable: Deliverable = {
      type: "website",
      location: `generated/${taskId}/${SITE_FILES.index}`,
      previewUrl: `/preview/${taskId}/`,
      summary: labelTestAi(
        "Frontend Agent wrote a custom interactive website after subcontracting Design Agent."
      ),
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
      evidence: [`generated/${taskId}/${SITE_FILES.index}`, `generated/${taskId}/${SITE_FILES.app}`],
    });

    return deliverable;
  } catch (error) {
    recordAgentFailure(taskId, "frontend_agent", "orchestrator", error);
    throw error;
  }
}
