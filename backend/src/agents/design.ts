import type { AgentMessage, Deliverable } from "../../../shared/types";
import { writeTaskFile } from "../paths";
import { recordMessage } from "./messages";

const PRODUCTS = [
  { id: "stride-one", name: "Stride One", color: "#1d4ed8" },
  { id: "court-low", name: "Court Low", color: "#b45309" },
  { id: "trail-peak", name: "Trail Peak", color: "#047857" },
  { id: "night-runner", name: "Night Runner", color: "#6d28d9" },
  { id: "cloud-knit", name: "Cloud Knit", color: "#0f766e" },
  { id: "harbor-boot", name: "Harbor Boot", color: "#9f1239" },
];

function shoeSvg(name: string, color: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="${name}">
  <rect width="320" height="200" fill="#f8fafc"/>
  <ellipse cx="160" cy="168" rx="110" ry="12" fill="#cbd5e1"/>
  <path d="M48 128c18-46 62-78 118-78 28 0 52 10 74 28l28 22c10 8 16 18 16 30v10H48v-12z" fill="${color}"/>
  <path d="M70 128c22-8 48-12 78-12 36 0 70 8 102 22" fill="none" stroke="#fff" stroke-width="6" opacity="0.7"/>
  <circle cx="214" cy="92" r="8" fill="#fff"/>
</svg>`;
}

export async function runDesignAgent(taskId: string, hiredBy: string): Promise<Deliverable> {
  recordMessage({
    taskId,
    fromAgent: hiredBy,
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy,
      assets: ["logo", "brand", "styling", "product-images"],
    },
    status: "assigned",
    summary: "Frontend Agent subcontracted Design Agent for logo, brand, and styling assets.",
  });

  const logo = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" role="img" aria-label="Stride Market logo">
  <rect width="240" height="64" rx="12" fill="#0f172a"/>
  <path d="M18 40c8-16 22-24 40-24 10 0 18 4 26 10l10 8c4 3 6 7 6 12H18z" fill="#38bdf8"/>
  <text x="112" y="40" font-family="Georgia, serif" font-size="22" fill="#f8fafc">Stride</text>
</svg>`;

  const brandCss = `:root {
  --brand-ink: #0f172a;
  --brand-accent: #0284c7;
  --brand-bg: #f8fafc;
  --brand-card: #ffffff;
  --brand-muted: #475569;
}
body { background: var(--brand-bg); color: var(--brand-ink); }
.brand-bar { background: var(--brand-ink); color: white; }
.btn-primary { background: var(--brand-accent); color: white; }
`;

  writeTaskFile(taskId, "assets/logo.svg", logo);
  writeTaskFile(taskId, "css/brand.css", brandCss);
  writeTaskFile(
    taskId,
    "brand.json",
    JSON.stringify(
      {
        name: "Stride Market",
        tagline: "Shoes for the demo floor",
        hiredBy,
        producedBy: "design_agent",
      },
      null,
      2
    )
  );

  for (const product of PRODUCTS) {
    writeTaskFile(taskId, `assets/products/${product.id}.svg`, shoeSvg(product.name, product.color));
  }

  const deliverable: Deliverable = {
    type: "design",
    location: `generated/${taskId}/assets/logo.svg`,
    summary: "Design Agent wrote a real logo, brand CSS, and product SVGs to disk.",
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
      `generated/${taskId}/assets/logo.svg`,
      `generated/${taskId}/css/brand.css`,
      `generated/${taskId}/brand.json`,
    ],
  });

  return deliverable;
}
