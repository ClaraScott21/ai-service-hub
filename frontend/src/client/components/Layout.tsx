import { ReactNode, useState } from "react";
import { CHAIN_CONFIG } from "@shared/types";
import { Notice, SECONDARY_BUTTON } from "../../components/ui";
import { WalletControls } from "../../components/WalletControls";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useTask } from "../hooks/useTask";
import { nextStep, stepStates, type StepId, type StepState } from "../lib/taskStatus";
import { TaskStatusBadge } from "./TaskStatusBadge";

export type ViewId = "marketplace" | "run" | "preview" | "dispute";

/** Creating and paying are on the same page. */
const STEPS: { id: StepId; view: ViewId; label: string; note?: string }[] = [
  { id: "create", view: "marketplace", label: "Create task" },
  { id: "pay", view: "marketplace", label: "Pay" },
  { id: "work", view: "run", label: "Agents work" },
  { id: "review", view: "preview", label: "Review" },
  { id: "dispute", view: "dispute", label: "Dispute", note: "only if needed" },
];

const CIRCLE: Record<StepState, string> = {
  todo: "border-slate-600 text-slate-400",
  now: "border-cyan-400 bg-cyan-400 text-slate-950",
  done: "border-emerald-500 bg-emerald-950 text-emerald-300",
  problem: "border-rose-400 bg-rose-950 text-rose-300",
};
const STATE_TEXT: Record<StepState, string> = {
  todo: "not started",
  now: "do this now",
  done: "done",
  problem: "has a problem",
};

export function Layout({
  view,
  onViewChange,
  children,
}: {
  view: ViewId;
  onViewChange: (view: ViewId) => void;
  children: ReactNode;
}) {
  const { taskId } = useCurrentTask();
  const { data: task } = useTask(taskId);
  const [openStep, setOpenStep] = useState<StepId>("create");
  const states = stepStates(task);
  const next = !taskId || task ? nextStep(task) : null;

  function openStepPage(step: (typeof STEPS)[number]) {
    setOpenStep(step.id);
    onViewChange(step.view);
    // Waits until the page is on screen.
    setTimeout(() => {
      const target = step.id === "pay" ? document.getElementById("pay") : null;
      if (target) target.scrollIntoView({ block: "start" });
      else window.scrollTo(0, 0);
    });
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 bg-slate-950/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-semibold text-slate-50 sm:text-2xl">AgentTrust</h1>
            <p className="text-xs text-slate-400 sm:text-sm">
              Arbitrum Sepolia testnet · USDC escrow · Kleros Court {CHAIN_CONFIG.kleros.courtId}
            </p>
          </div>
          <WalletControls />
        </div>
      </header>

      <nav aria-label="Steps" className="border-b border-slate-800 bg-slate-950/30">
        <ol className="mx-auto grid max-w-6xl grid-cols-5 gap-1 px-2 py-3 sm:gap-2 sm:px-6">
          {STEPS.map((step, index) => {
            const isOpen = step.view === view && (view !== "marketplace" || step.id === openStep);
            const state = states[step.id];
            return (
              <li key={step.id} className="min-w-0">
                <button
                  type="button"
                  aria-current={isOpen ? "page" : undefined}
                  className={`flex h-full w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300 sm:flex-row sm:gap-3 sm:px-3 sm:text-left ${
                    isOpen ? "bg-slate-800 text-slate-50" : "text-slate-300 hover:bg-slate-900"
                  }`}
                  onClick={() => openStepPage(step)}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${CIRCLE[state]}`}
                  >
                    {state === "done" ? "✓" : state === "problem" ? "!" : index + 1}
                  </span>
                  <span className="min-w-0 text-xs font-medium leading-tight sm:text-sm">
                    {step.label}
                    {step.note ? (
                      <span className="hidden text-xs font-normal text-slate-400 lg:block">
                        {step.note}
                      </span>
                    ) : null}
                    <span className="sr-only"> ({STATE_TEXT[state]})</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {next ? (
          <Notice tone={next.tone}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                {task ? <TaskStatusBadge status={task.status} /> : null}
                <p>{next.text}</p>
              </div>
              {STEPS.filter(
                (step) => step.id === next.step && (step.view !== view || step.id === "pay")
              ).map((step) => (
                <button
                  key={step.id}
                  type="button"
                  className={SECONDARY_BUTTON}
                  onClick={() => openStepPage(step)}
                >
                  {next.action}
                </button>
              ))}
            </div>
          </Notice>
        ) : null}
        {children}
        {taskId ? (
          <p className="break-all border-t border-slate-800 pt-4 text-xs text-slate-500">
            Current task: {taskId}
          </p>
        ) : null}
      </main>
    </div>
  );
}
