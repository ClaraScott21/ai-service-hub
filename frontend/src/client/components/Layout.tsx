import type { ReactNode } from "react";
import { CHAIN_CONFIG, SubtaskStatus, TaskStatus } from "@shared/types";
import { KlerafiLogo } from "../../components/KlerafiLogo";
import { Notice, SECONDARY_BUTTON } from "../../components/ui";
import { readSavedCreateTx } from "../../lib/payment";
import { WalletControls } from "../../components/WalletControls";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { usePlanConfirmation } from "../hooks/usePlanConfirmation";
import { useTask } from "../hooks/useTask";
import { nextStep, stepStates, type StepId, type StepState } from "../lib/taskStatus";
import { TaskStatusBadge } from "./TaskStatusBadge";

const STEPS: { id: StepId; label: string; note?: string }[] = [
  { id: "create", label: "Create task" },
  { id: "pay", label: "Pay" },
  { id: "work", label: "Agents work" },
  { id: "review", label: "Review" },
  { id: "dispute", label: "Dispute", note: "only if needed" },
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
  step: openStep,
  onOpenStep,
  children,
}: {
  step: StepId;
  onOpenStep: (step: StepId) => void;
  children: ReactNode;
}) {
  const { taskId } = useCurrentTask();
  const { data: task } = useTask(taskId);
  const { isConfirmed } = usePlanConfirmation(task);
  // Only while the backend says that an agent is working now.
  const isWorking =
    task?.status === TaskStatus.Running &&
    task.subtasks.some((subtask) => subtask.status === SubtaskStatus.Running);
  // A payment that was already sent also counts, for example after a page refresh.
  const isPlanConfirmed = isConfirmed || (!!task && !!readSavedCreateTx(task.id));
  const states = stepStates(task, isPlanConfirmed);
  // The chat already asks what to build, so an empty first step needs no extra box.
  const isFirstStep = !taskId && openStep === "create";
  const next = !isFirstStep && (!taskId || task) ? nextStep(task, isPlanConfirmed) : null;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 bg-slate-950/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <KlerafiLogo isWorking={isWorking} className="h-12 w-12 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-slate-50 sm:text-2xl">Klerafi</h1>
              <p className="text-xs text-slate-400 sm:text-sm">
                Arbitrum Sepolia testnet · USDC escrow · Kleros Court {CHAIN_CONFIG.kleros.courtId}
              </p>
            </div>
          </div>
          <WalletControls />
        </div>
      </header>

      <nav aria-label="Steps" className="border-b border-slate-800 bg-slate-950/30">
        <ol className="mx-auto grid max-w-6xl grid-cols-5 gap-1 px-2 py-3 sm:gap-2 sm:px-6">
          {STEPS.map((step, index) => {
            const isOpen = step.id === openStep;
            const state = states[step.id];
            return (
              <li key={step.id} className="min-w-0">
                <button
                  type="button"
                  aria-current={isOpen ? "page" : undefined}
                  className={`flex h-full w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300 sm:flex-row sm:gap-3 sm:px-3 sm:text-left ${
                    isOpen ? "bg-slate-800 text-slate-50" : "text-slate-300 hover:bg-slate-900"
                  }`}
                  onClick={() => onOpenStep(step.id)}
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
              {next.step !== openStep ? (
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  onClick={() => onOpenStep(next.step)}
                >
                  {next.action}
                </button>
              ) : null}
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
