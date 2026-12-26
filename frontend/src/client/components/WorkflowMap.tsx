import type { ReactNode } from "react";
import type { AgentProfile, Subtask, TaskRecord } from "@shared/types";
import { AgentCategory, SubtaskStatus, TaskStatus } from "@shared/types";
import { TASK_STATUS } from "../lib/taskStatus";
import { AgentLogo, agentHue } from "./AgentLogo";

type Glow = "waiting" | "working" | "completed" | "failed";

const NODE: Record<Glow, string> = {
  waiting: "border-slate-700 bg-slate-900/80",
  working: "map-working border-sky-400 bg-sky-950/60",
  completed:
    "border-emerald-400 bg-emerald-950/50 shadow-[0_0_10px_rgba(52,211,153,.55),0_0_30px_rgba(52,211,153,.25)]",
  failed:
    "border-rose-500 bg-rose-950/50 shadow-[0_0_10px_rgba(244,63,94,.6),0_0_30px_rgba(244,63,94,.3)]",
};
const LABEL: Record<Glow, string> = {
  waiting: "text-slate-300",
  working: "text-sky-300",
  completed: "text-emerald-300",
  failed: "text-rose-300",
};
const LINE: Record<Glow, string> = {
  waiting: "text-slate-600",
  working: "text-sky-400",
  completed: "text-emerald-400",
  failed: "text-rose-500",
};
const ICON: Record<Glow, string> = { waiting: "○", working: "●", completed: "✓", failed: "✕" };

interface MapNode {
  agentId: string;
  subtasks: Subtask[];
  hiredBy?: string;
  /** Agents that this agent hired. */
  hired: MapNode[];
}

/** One node for each agent in the plan. An agent goes under another one only if that one hired it. */
export function planNodes(task: TaskRecord): MapNode[] {
  const ids = [...new Set([...task.subtasks.map((item) => item.assignedAgent), ...task.selectedAgents])];
  const nodes = new Map<string, MapNode>(
    ids.map((agentId) => {
      const subtasks = task.subtasks.filter((item) => item.assignedAgent === agentId);
      const hiredBy = subtasks.find((item) => item.hiredByAgentId)?.hiredByAgentId;
      return [agentId, { agentId, subtasks, hiredBy, hired: [] }];
    })
  );
  const isUnder = (node: MapNode, above: MapNode): boolean => {
    // Follows the hiring up. The limit stops a wrong loop in the data.
    let current: MapNode | undefined = node;
    for (let i = 0; i < ids.length && current; i++) {
      if (current === above) return true;
      current = current.hiredBy ? nodes.get(current.hiredBy) : undefined;
    }
    return false;
  };
  const top: MapNode[] = [];
  for (const node of nodes.values()) {
    const boss = node.hiredBy ? nodes.get(node.hiredBy) : undefined;
    if (boss && !isUnder(boss, node)) boss.hired.push(node);
    else top.push(node);
  }
  return top;
}

const IS_OVER: TaskStatus[] = [TaskStatus.Failed, TaskStatus.Refunded];

function agentState(node: MapNode, task: TaskRecord): { glow: Glow; text: string } {
  const has = (status: SubtaskStatus) => node.subtasks.some((item) => item.status === status);
  const isOver = IS_OVER.includes(task.status);
  if (!node.subtasks.length) return { glow: "waiting", text: "No status from the backend" };
  if (has(SubtaskStatus.Failed)) return { glow: "failed", text: "Failed" };
  if (has(SubtaskStatus.Running)) {
    // The task ended, so this old status must not look like live work.
    return isOver
      ? { glow: "waiting", text: "Stopped while working" }
      : { glow: "working", text: "Working" };
  }
  if (node.subtasks.every((item) => item.status === SubtaskStatus.Completed)) {
    return { glow: "completed", text: "Completed" };
  }
  if (has(SubtaskStatus.Disputed)) return { glow: "waiting", text: "In dispute" };
  return { glow: "waiting", text: isOver ? "Not started" : "Waiting" };
}

function outcomeState(task: TaskRecord): { glow: Glow; text: string; note: string } {
  const text = TASK_STATUS[task.status]?.text ?? task.status;
  switch (task.status) {
    case TaskStatus.Failed:
      return { glow: "failed", text, note: "No finished work was delivered." };
    case TaskStatus.Submitted:
    case TaskStatus.Approved:
    case TaskStatus.Released:
      return { glow: "completed", text, note: "The work was submitted on-chain." };
    case TaskStatus.Disputed:
      return { glow: "waiting", text, note: "Kleros jurors decide." };
    case TaskStatus.Refunded:
      return { glow: "waiting", text, note: "The USDC went back to the client." };
    default:
      return { glow: "waiting", text: "Waiting", note: "The finished work will be here." };
  }
}

function Node({
  glow,
  text,
  title,
  icon,
  children,
}: {
  glow: Glow;
  text: string;
  title: string;
  icon: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      data-glow={glow}
      className={`w-full min-w-0 rounded-2xl border-2 p-3.5 transition-colors duration-500 ${NODE[glow]}`}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center">{icon}</span>
        <div className="min-w-0">
          <h4 className="break-words text-sm font-semibold leading-tight text-slate-50">{title}</h4>
          <p className={`mt-1 text-xs font-semibold ${LABEL[glow]}`}>
            <span aria-hidden="true">{ICON[glow]}&nbsp;</span>
            {text}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

/** A line with an arrow. It points down on a phone, and to the right in a wide map. */
function Line({ glow, isWide }: { glow: Glow; isWide: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center ${LINE[glow]} ${isWide ? "lg:mt-7 lg:w-10 lg:self-start" : ""}`}
    >
      <svg viewBox="0 0 12 36" className={`h-9 w-3 ${isWide ? "lg:hidden" : ""}`} fill="none">
        <path d="M6 0V32" className={glow === "working" ? "map-flow" : ""} stroke="currentColor" strokeWidth="2" />
        <path d="M2 28l4 6 4-6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      {isWide ? (
        <svg viewBox="0 0 40 12" className="hidden h-3 w-10 lg:block" fill="none">
          <path d="M0 6H36" className={glow === "working" ? "map-flow" : ""} stroke="currentColor" strokeWidth="2" />
          <path d="M32 2l6 4-6 4" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      ) : null}
    </div>
  );
}

const DOT = "flex h-10 w-10 items-center justify-center rounded-full border-2 border-current text-base";

export function WorkflowMap({ task, agents }: { task: TaskRecord; agents: AgentProfile[] }) {
  const nodes = planNodes(task);
  // More agents than this do not fit next to each other, so the map stays vertical.
  const isWide = nodes.length <= 3;
  const isPaid = !!task.fundTxHash;
  const outcome = outcomeState(task);
  const nameOf = (id: string) => agents.find((agent) => agent.id === id)?.name ?? id;

  const flat = (list: MapNode[]): MapNode[] => list.flatMap((node) => [node, ...flat(node.hired)]);
  const working = flat(nodes).filter((node) => agentState(node, task).glow === "working");

  function renderAgent(node: MapNode): ReactNode {
    const state = agentState(node, task);
    const index = agents.findIndex((agent) => agent.id === node.agentId);
    return (
      <div className="w-full min-w-0">
        <Node
          glow={state.glow}
          text={state.text}
          title={nameOf(node.agentId)}
          icon={
            <AgentLogo
              agent={agents[index] ?? { id: node.agentId, category: AgentCategory.Other }}
              hue={agentHue(Math.max(index, 0))}
              className={`h-11 w-11 ${state.glow === "waiting" ? "opacity-50 grayscale" : ""}`}
            />
          }
        >
          {node.subtasks.map((item) => (
            <p key={item.id} className="mt-2 line-clamp-3 break-words text-xs leading-relaxed text-slate-300">
              {item.description}
            </p>
          ))}
          {node.hiredBy ? (
            <p className="mt-2 text-xs text-slate-400">Hired by {nameOf(node.hiredBy)}</p>
          ) : null}
        </Node>
        {node.hired.map((child) => (
          <div key={child.agentId} className="ml-3 min-w-0 border-l-2 border-dashed border-violet-400 pl-3 pt-3">
            <p className="mb-2 text-xs font-medium text-violet-300">↳ hired</p>
            {renderAgent(child)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="map-grid rounded-2xl border border-slate-800 bg-slate-950 p-4 sm:p-6">
        <ol
          aria-label="Workflow"
          className={`mx-auto flex max-w-md flex-col items-stretch ${isWide ? "lg:max-w-none lg:flex-row lg:items-start" : ""}`}
        >
          <li className={isWide ? "lg:w-40 lg:shrink-0" : ""}>
            <Node
              glow={isPaid ? "completed" : "waiting"}
              text={isPaid ? "Paid" : "Waiting for payment"}
              title="Start"
              icon={<span className={`${DOT} ${isPaid ? "text-emerald-300" : "text-slate-500"}`}>▶</span>}
            />
          </li>
          {nodes.map((node) => (
            <li
              key={node.agentId}
              className={`flex min-w-0 flex-col ${isWide ? "lg:flex-1 lg:flex-row" : ""}`}
            >
              <Line glow={agentState(node, task).glow} isWide={isWide} />
              {renderAgent(node)}
            </li>
          ))}
          <li className={`flex flex-col ${isWide ? "lg:w-52 lg:shrink-0 lg:flex-row" : ""}`}>
            <Line glow={outcome.glow} isWide={isWide} />
            <Node
              glow={outcome.glow}
              text={outcome.text}
              title="Outcome"
              icon={<span className={`${DOT} ${LABEL[outcome.glow]}`}>⚑</span>}
            >
              <p className="mt-2 text-xs text-slate-400">{outcome.note}</p>
            </Node>
          </li>
        </ol>
      </div>
      {working.length > 1 ? (
        <p className="text-sm font-medium text-sky-300" role="status">
          Working at the same time: {working.map((node) => nameOf(node.agentId)).join(", ")}
        </p>
      ) : null}
      <p className="text-xs text-slate-400">
        Agents are in the order of your plan. The backend does not report the exact running order.
      </p>
    </div>
  );
}
