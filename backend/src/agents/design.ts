import type { Deliverable } from "../../../shared/types";
import { writeTaskFile } from "../paths";
import { labelTestAi } from "../services/test-ai-label";
import { completeValidatedJson } from "./llm-retry";
import { recordAgentFailure, recordMessage } from "./messages";
import {
  SITE_FILES,
  asObject,
  assertNoExternalNetworkDeps,
  assertSvg,
  invalidLlmOutput,
  normalizeHexColor,
  requireNonEmptyString,
  requireTask,
  sanitizeCss,
  taskBrief,
} from "./site-validate";

export const DESIGN_AGENT_SYSTEM_PROMPT = `You are the AgentTrust Design Agent.
Create a custom brand identity for the client's actual website task.
Do not default to a shoe store or any other unrelated demo brand.

Return JSON only with this shape:
{
  "brandName": "short brand name that matches the task",
  "tagline": "one-line tagline for this task",
  "palette": {
    "ink": "#0f172a",
    "accent": "#0f766e",
    "background": "#f8fafc",
    "card": "#ffffff",
    "muted": "#475569"
  },
  "stylesCss": "complete modern CSS for the site, using the palette, no external URLs",
  "logoSvg": "complete SVG document for the logo, no scripts"
}

Rules:
- Match the client's description and acceptance criteria.
- stylesCss must be self-contained and must not import CDNs or remote fonts.
- logoSvg must be valid SVG with an <svg> root and no <script> tags.
- Do not invent a different product than the client asked for.`;

export function requirePalette(value: unknown): Record<string, string> {
  const palette = asObject(value, "palette");
  const keys = ["ink", "accent", "background", "card", "muted"];
  const next: Record<string, string> = {};
  for (const key of keys) {
    const color = requireNonEmptyString(palette[key], `palette.${key}`);
    const normalized = normalizeHexColor(color);
    if (!normalized) {
      throw invalidLlmOutput(`palette.${key} must be a hex color`);
    }
    next[key] = normalized;
  }
  return next;
}

export interface DesignAgentOutput {
  brandName: string;
  tagline: string;
  palette: Record<string, string>;
  stylesCss: string;
  logoSvg: string;
}

export function parseDesignAgentOutput(raw: unknown): DesignAgentOutput {
  const output = asObject(raw, "Design Agent output");
  const brandName = requireNonEmptyString(output.brandName, "brandName");
  const tagline = requireNonEmptyString(output.tagline, "tagline");
  const palette = requirePalette(output.palette);
  const stylesCss = sanitizeCss(requireNonEmptyString(output.stylesCss, "stylesCss"));
  const logoSvg = requireNonEmptyString(output.logoSvg, "logoSvg");

  assertSvg(logoSvg);
  assertNoExternalNetworkDeps(stylesCss, SITE_FILES.styles);
  assertNoExternalNetworkDeps(logoSvg, SITE_FILES.logo);

  return { brandName, tagline, palette, stylesCss, logoSvg };
}

export async function runDesignAgent(taskId: string, hiredBy: string): Promise<Deliverable> {
  const task = requireTask(taskId);

  recordMessage({
    taskId,
    fromAgent: hiredBy,
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy,
      assets: ["logo", "brand", "styling"],
      description: task.description,
    },
    status: "assigned",
    summary: "Frontend Agent subcontracted Design Agent for a custom logo, brand, and styling.",
  });

  try {
    const { brandName, tagline, palette, stylesCss, logoSvg } = await completeValidatedJson(
      DESIGN_AGENT_SYSTEM_PROMPT,
      JSON.stringify(
        {
          ...taskBrief(task),
          hiredBy,
          outputFiles: [SITE_FILES.logo, SITE_FILES.styles, SITE_FILES.tokens],
        },
        null,
        2
      ),
      parseDesignAgentOutput
    );

    writeTaskFile(taskId, SITE_FILES.logo, logoSvg.trim() + "\n");
    writeTaskFile(taskId, SITE_FILES.styles, stylesCss.trim() + "\n");
    writeTaskFile(
      taskId,
      SITE_FILES.tokens,
      JSON.stringify(
        {
          brandName,
          tagline,
          palette,
          hiredBy,
          producedBy: "design_agent",
        },
        null,
        2
      )
    );

    const deliverable: Deliverable = {
      type: "design",
      location: `generated/${taskId}/${SITE_FILES.logo}`,
      summary: labelTestAi(
        `Design Agent wrote a custom ${brandName} logo, styles.css, and design-tokens.json for this task.`
      ),
      verified: false,
    };

    recordMessage({
      taskId,
      fromAgent: "design_agent",
      toAgent: hiredBy,
      action: "deliverable_ready",
      status: "completed",
      deliverable,
      summary: deliverable.summary,
      evidence: [
        `generated/${taskId}/${SITE_FILES.logo}`,
        `generated/${taskId}/${SITE_FILES.styles}`,
        `generated/${taskId}/${SITE_FILES.tokens}`,
      ],
    });

    return deliverable;
  } catch (error) {
    recordAgentFailure(taskId, "design_agent", hiredBy, error);
    throw error;
  }
}
