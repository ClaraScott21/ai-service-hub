import { useId, type ReactNode } from "react";
import type { AgentProfile } from "@shared/types";
import { AgentCategory } from "@shared/types";

/** Drawn for this app. Each one fits in the middle of a 64 x 64 logo. */
const SYMBOLS: Record<AgentCategory, ReactNode> = {
  // A browser window with a play arrow.
  [AgentCategory.Frontend]: (
    <>
      <rect x="19" y="21" width="26" height="22" rx="4" />
      <path d="M19 27h26M29 31.5v7l6-3.5z" />
    </>
  ),
  // A curve with its two handles.
  [AgentCategory.Design]: (
    <>
      <path d="M20 42C20 27 44 37 44 22" />
      <path d="M20 42V30M44 22v12" strokeDasharray="2 3" />
      <circle cx="20" cy="42" r="2.5" />
      <circle cx="44" cy="22" r="2.5" />
    </>
  ),
  // Three stacked layers.
  [AgentCategory.Backend]: (
    <path d="M32 19l13 6-13 6-13-6zM19 32l13 6 13-6M19 39l13 6 13-6" />
  ),
  // A check mark inside scanner corners.
  [AgentCategory.Testing]: (
    <path d="M20 26v-6h6M38 20h6v6M44 38v6h-6M26 44h-6v-6M25.5 32.5l4.5 4.5 9-10" />
  ),
  // A signal that spreads from one point.
  [AgentCategory.Marketing]: (
    <>
      <path d="M21 36v-8l12-7v22zM38 27a7 7 0 010 10M42 22.5a13 13 0 010 19" />
      <path d="M25 38l2 6" />
    </>
  ),
  // A lens with a spark in it.
  [AgentCategory.Research]: (
    <>
      <circle cx="30" cy="30" r="10" />
      <path d="M37.5 37.5L45 45M30 25l1.5 3.5L35 30l-3.5 1.5L30 35l-1.5-3.5L25 30l3.5-1.5z" />
    </>
  ),
  // A shield with a keyhole.
  [AgentCategory.Security]: (
    <>
      <path d="M32 18l12 4.5V32c0 7-5 11.5-12 14-7-2.5-12-7-12-14v-9.5z" />
      <circle cx="32" cy="29.5" r="3" />
      <path d="M32 32.5V38" />
    </>
  ),
  // Bars with a line through their tops.
  [AgentCategory.Data]: (
    <>
      <path d="M21 45v-9M28.5 45V32M36 45V35M43.5 45V27" />
      <path d="M20 29l8.5-5 7.5 3 8-8" />
    </>
  ),
  // A pen that leaves a line.
  [AgentCategory.Writing]: (
    <path d="M24 38l2-7 13-12 5 5-12 13zM36 22l5 5M19 45c5-4 8 3 13 0s7-2 13 0" />
  ),
  // One centre that connects the others.
  [AgentCategory.Orchestrator]: (
    <>
      <circle cx="32" cy="32" r="4.5" />
      <circle cx="32" cy="19.5" r="2.5" />
      <circle cx="21" cy="39" r="2.5" />
      <circle cx="43" cy="39" r="2.5" />
      <path d="M32 22v5.5M23.2 37.7l4.8-3M40.8 37.7l-4.8-3" />
    </>
  ),
  // A star with two small ones.
  [AgentCategory.Other]: (
    <path d="M31 20l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM43 19v5M40.5 21.5h5M42 42v4M40 44h4" />
  ),
};

function hashOf(text: string): number {
  let hash = 7;
  for (const letter of text) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return hash;
}

/** A different color for each place in the list. 137.5 degrees keeps neighbours far apart. */
export function agentHue(index: number): number {
  return Math.round(190 + index * 137.5) % 360;
}

/** The symbol comes from the category. The frame comes from the agent ID, so it stays the same. */
export function AgentLogo({
  agent,
  hue,
  className,
}: {
  agent: Pick<AgentProfile, "id" | "category">;
  hue: number;
  className: string;
}) {
  const gradientId = useId();
  const hash = hashOf(agent.id);
  const sides = 5 + (hash % 4);
  const turn = (hash >>> 4) % 360;
  const points = Array.from({ length: sides }, (_, index) => {
    const angle = ((index * 360) / sides + turn) * (Math.PI / 180);
    return [32 + 28 * Math.cos(angle), 32 + 28 * Math.sin(angle)].map((n) => n.toFixed(1));
  });
  const moons = [points[0], points[1 + ((hash >>> 8) % (sides - 1))]];

  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 95% 78%)`} />
          <stop offset="1" stopColor={`hsl(${hue + 45} 90% 58%)`} />
        </linearGradient>
      </defs>
      <polygon
        points={points.map((point) => point.join(",")).join(" ")}
        fill={`hsl(${hue} 70% 14%)`}
        stroke={`url(#${gradientId})`}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <g
        stroke={`url(#${gradientId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {SYMBOLS[agent.category] ?? SYMBOLS[AgentCategory.Other]}
      </g>
      {moons.map(([cx, cy], index) => (
        <circle key={index} cx={cx} cy={cy} r="3.2" fill={`hsl(${hue + 45} 95% 72%)`} />
      ))}
    </svg>
  );
}
