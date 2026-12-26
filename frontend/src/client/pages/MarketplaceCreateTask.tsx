import { FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PlanTaskRequest } from "@shared/types";
import { api, ApiRequestError } from "../../api/client";
import { AgentCard } from "../components/AgentCard";
import { ClarifyQuestionsPanel } from "../components/ClarifyQuestionsPanel";
import { ErrorMessage } from "../../components/ErrorMessage";
import { PlanSummary } from "../components/PlanSummary";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useAgents } from "../hooks/useAgents";
import { useIsPaying } from "../hooks/usePayment";
import { taskQueryKey, useTask } from "../hooks/useTask";
import { useWallet } from "../../hooks/useWallet";
import { formatUsdcPrice, parseUsdcInput } from "../../lib/format";
import {
  analyzePromptClarity,
  applyClarifications,
  type ClarifyAnswers,
} from "../lib/promptClarifier";

const FIELD_CLASS =
  "mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/30";
const BUDGET_PRESETS = ["6", "10"];

function planErrorText(error: Error): string {
  if (error instanceof ApiRequestError && error.code === "BUDGET_TOO_LOW") {
    // The backend message uses base units, so show the same numbers as USDC.
    const details = error.details as { quotedPriceUsdc?: string; budgetUsdc?: string } | undefined;
    if (details?.quotedPriceUsdc && details.budgetUsdc) {
      return `This task costs ${formatUsdcPrice(details.quotedPriceUsdc)}, but your budget is ${formatUsdcPrice(details.budgetUsdc)}. Raise your budget and try again.`;
    }
  }
  return error instanceof ApiRequestError ? `${error.message} (${error.code})` : error.message;
}

function promptKey(description: string, criteria: string): string {
  return `${description.trim()}\n---\n${criteria.trim()}`;
}

export function MarketplaceCreateTask() {
  const queryClient = useQueryClient();
  const wallet = useWallet();
  const { taskId, setTaskId } = useCurrentTask();
  const agents = useAgents();
  const isPaying = useIsPaying();
  const currentTask = useTask(taskId);

  const [description, setDescription] = useState(
    "Build me an online shoe store with product listings, a shopping cart, and checkout."
  );
  const [budget, setBudget] = useState("");
  const [criteria, setCriteria] = useState("");
  const [isConfirmed, setIsConfirmed] = useState(false);
  // Remembers which plan was accepted, so a new plan always starts unticked.
  // The payment step checks isFinalListAccepted before any wallet request.
  const [acceptedPlan, setAcceptedPlan] = useState<string | null>(null);
  const currentPlan = currentTask.data
    ? `${currentTask.data.id}:${currentTask.data.acceptanceCriteria}`
    : null;
  const isFinalListAccepted = currentPlan !== null && acceptedPlan === currentPlan;
  const [formError, setFormError] = useState<string | null>(null);
  const [showClarify, setShowClarify] = useState(false);
  const [clarifyHandledKey, setClarifyHandledKey] = useState<string | null>(null);
  const [clarifyAnswers, setClarifyAnswers] = useState<ClarifyAnswers>({});

  const plan = useMutation({
    mutationFn: (request: PlanTaskRequest) => api.planTask(request),
    onSuccess: ({ task }) => {
      queryClient.setQueryData(taskQueryKey(task.id), task);
      setTaskId(task.id);
    },
  });

  const allAgentsPrice = agents.data
    ?.reduce((total, agent) => total + BigInt(agent.priceUsdc), 0n)
    .toString();

  const clarity = analyzePromptClarity(description, criteria);

  function resetClarifyIfPromptChanged(nextDescription: string, nextCriteria: string) {
    const nextKey = promptKey(nextDescription, nextCriteria);
    if (clarifyHandledKey && clarifyHandledKey !== nextKey) {
      setClarifyHandledKey(null);
    }
    if (showClarify) setClarifyAnswers({});
  }

  function submitPlan(nextDescription: string, nextCriteria: string, confirmed: boolean) {
    const budgetUsdc = parseUsdcInput(budget);
    if (!wallet.address) return setFormError("Connect your wallet first.");
    if (!nextDescription.trim()) return setFormError("Describe your task.");
    if (!budgetUsdc) {
      return setFormError("Enter a budget above 0, with up to 6 decimals. Example: 6 or 6.5");
    }
    if (!nextCriteria.trim()) return setFormError("Add at least one acceptance criterion.");
    if (!confirmed) return setFormError("Tick the box to confirm how the work will be judged.");

    plan.mutate({
      clientWallet: wallet.address,
      description: nextDescription.trim(),
      budgetUsdc,
      acceptanceCriteria: nextCriteria.trim(),
    });
  }

  function maybeAskClarifyingQuestions(): boolean {
    const key = promptKey(description, criteria);
    if (clarity.needsClarification && clarifyHandledKey !== key) {
      setShowClarify(true);
      return true;
    }
    return false;
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (plan.isPending || isPaying) return;
    plan.reset();
    setFormError(null);

    if (!description.trim()) return setFormError("Describe your task.");
    if (maybeAskClarifyingQuestions()) return;

    submitPlan(description, criteria, isConfirmed);
  }

  function onApplyClarifications() {
    if (plan.isPending || isPaying) return;
    plan.reset();
    setFormError(null);

    const enriched = applyClarifications(description, criteria, clarifyAnswers);
    setDescription(enriched.description);
    setCriteria(enriched.acceptanceCriteria);
    setClarifyHandledKey(promptKey(enriched.description, enriched.acceptanceCriteria));
    setShowClarify(false);
    submitPlan(enriched.description, enriched.acceptanceCriteria, isConfirmed);
  }

  function onSkipClarifications() {
    if (plan.isPending || isPaying) return;
    plan.reset();
    setFormError(null);
    setClarifyHandledKey(promptKey(description, criteria));
    setShowClarify(false);
    submitPlan(description, criteria, isConfirmed);
  }

  function onCheckPromptClarity() {
    if (!description.trim()) return setFormError("Describe your task.");
    setFormError(null);
    setShowClarify(true);
  }

  const errorText = formError ?? (plan.error ? planErrorText(plan.error) : null);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Marketplace</h2>
        {agents.isPending ? <p className="text-sm text-slate-400">Loading agents…</p> : null}
        {agents.error ? <ErrorMessage>{agents.error.message}</ErrorMessage> : null}
        {agents.data?.length === 0 ? (
          <p className="text-sm text-slate-400">The backend returned no agents.</p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2">
          {agents.data?.map((agent) => <AgentCard key={agent.id} agent={agent} />)}
        </div>
      </section>

      <form
        onSubmit={onSubmit}
        className="min-w-0 max-w-2xl space-y-5 rounded-2xl border border-slate-800/80 bg-slate-900/70 p-6 shadow-xl"
        noValidate
      >
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-cyan-400">New request</p>
          <h3 className="mt-1 text-xl font-semibold text-slate-50">Create a task</h3>
          <p className="mt-1 text-sm text-slate-400">
            Describe the work, set a USDC budget, and list the pass/fail checks.
          </p>
        </div>
        <fieldset disabled={plan.isPending || isPaying} className="min-w-0 space-y-5 disabled:opacity-60">
          <label className="block text-sm font-medium text-slate-200" htmlFor="task-description">
            Task
            <textarea
              id="task-description"
              className={FIELD_CLASS}
              rows={3}
              value={description}
              onChange={(event) => {
                const next = event.target.value;
                setDescription(next);
                resetClarifyIfPromptChanged(next, criteria);
              }}
            />
          </label>
          <div>
            <label className="block text-sm font-medium text-slate-200" htmlFor="task-budget">
              Budget (USDC)
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                id="task-budget"
                className={`${FIELD_CLASS} mt-0 sm:flex-1`}
                inputMode="decimal"
                placeholder="Example: 6"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {BUDGET_PRESETS.map((preset) => {
                  const selected = budget.trim() === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={`rounded-full border px-3 py-2 text-xs font-medium transition ${
                        selected
                          ? "border-cyan-400 bg-cyan-400 text-slate-950"
                          : "border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-500/60 hover:text-cyan-200"
                      }`}
                      onClick={() => setBudget(preset)}
                    >
                      {preset} USDC
                    </button>
                  );
                })}
              </div>
            </div>
            {allAgentsPrice && agents.data?.length ? (
              <span className="mt-1.5 block text-xs text-slate-400">
                Hiring all {agents.data.length} agents costs {formatUsdcPrice(allAgentsPrice)}.
              </span>
            ) : null}
          </div>
          <label className="block text-sm font-medium text-slate-200" htmlFor="task-criteria">
            Acceptance criteria (one per line)
            <textarea
              id="task-criteria"
              className={FIELD_CLASS}
              rows={5}
              placeholder={
                "Example:\nThe store shows products with prices\nI can add a product to the cart"
              }
              value={criteria}
              onChange={(event) => {
                const next = event.target.value;
                setCriteria(next);
                // The client must confirm the list again after changing it.
                setIsConfirmed(false);
                resetClarifyIfPromptChanged(description, next);
              }}
            />
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-3 text-sm text-slate-200">
            <input
              type="checkbox"
              className="mt-1 accent-cyan-400"
              checked={isConfirmed}
              onChange={(event) => setIsConfirmed(event.target.checked)}
            />
            Your work will be judged only by this list
          </label>
          {showClarify ? (
            <ClarifyQuestionsPanel
              questions={clarity.questions}
              answers={clarifyAnswers}
              onAnswerChange={(id, value) =>
                setClarifyAnswers((current) => ({ ...current, [id]: value }))
              }
              onApply={onApplyClarifications}
              onSkip={onSkipClarifications}
            />
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              className="rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
              type="submit"
            >
              {plan.isPending ? "Planning…" : "Plan task"}
            </button>
            <button
              type="button"
              className="text-sm text-slate-400 underline-offset-2 transition hover:text-slate-200 hover:underline"
              onClick={onCheckPromptClarity}
            >
              Check prompt clarity
            </button>
          </div>
        </fieldset>
        {errorText ? <ErrorMessage>{errorText}</ErrorMessage> : null}
        <p className="text-xs text-slate-400">
          Planning is free and does not move USDC.
          {taskId ? " A new plan replaces the current task on this screen." : ""}
        </p>
      </form>

      {currentTask.isLoading ? (
        <p className="text-sm text-slate-400">Loading your current task…</p>
      ) : null}
      {taskId && currentTask.error ? (
        <div className="space-y-2">
          <ErrorMessage>{`Could not load the current task. ${currentTask.error.message}`}</ErrorMessage>
          <button
            className="rounded bg-slate-800 px-3 py-2 text-sm"
            onClick={() => setTaskId(null)}
          >
            Clear current task
          </button>
        </div>
      ) : null}
      {currentTask.data ? (
        <PlanSummary
          task={currentTask.data}
          agents={agents.data ?? []}
          connectedAddress={wallet.address}
          isFinalListAccepted={isFinalListAccepted}
          onFinalListAcceptedChange={(accepted) => setAcceptedPlan(accepted ? currentPlan : null)}
        />
      ) : null}
    </div>
  );
}
