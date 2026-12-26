import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import { signMessage } from "wagmi/actions";
import { buildClientPlanMessage, type PlanTaskRequest } from "@shared/types";
import { api, ApiRequestError } from "../../api/client";
import { AgentCard } from "../components/AgentCard";
import { AgentCarousel } from "../components/AgentCarousel";
import { AppMessage, Bubble, Composer, UserMessage } from "../components/Chat";
import { ErrorMessage } from "../../components/ErrorMessage";
import {
  CARD,
  Empty,
  FIELD,
  HINT,
  LABEL,
  Loading,
  Notice,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "../../components/ui";
import { DeadlinePicker } from "../components/DeadlinePicker";
import { PlanSummary } from "../components/PlanSummary";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useAgents } from "../hooks/useAgents";
import { useIsPaying } from "../hooks/usePayment";
import { usePlanConfirmation } from "../hooks/usePlanConfirmation";
import { taskQueryKey, useTask } from "../hooks/useTask";
import { useWallet } from "../../hooks/useWallet";
import { formatUsdcPrice, parseUsdcInput } from "../../lib/format";
import { DEFAULT_DELIVERY_MINUTES } from "../lib/deadline";
import { clarifyTask, type ClarifyAnswers, type ClarifyQuestion } from "../lib/clarifyApi";
import { applyClarifications, composeClarifyAnswer } from "../lib/promptClarifier";

const BUDGET_PRESETS = ["0.1", "1"];
const EXAMPLE =
  "Build me an online shoe store with product listings, a shopping cart, and checkout.";
const BUDGET_ERROR = "Enter a budget above 0, with up to 6 decimals. Example: 0.1 or 1";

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

/** The line that an answer adds to the acceptance criteria. Empty for a skipped question. */
function criterionOf(question: ClarifyQuestion, answer: string): string {
  return applyClarifications("", "", { [question.id]: answer }, [question]).acceptanceCriteria;
}

function withoutLines(text: string, lines: string[]): string {
  return text
    .split("\n")
    .filter((line) => !line.trim() || !lines.includes(line.trim()))
    .join("\n");
}

/** Plan a task in a chat, and confirm the plan. The chat steps come from what is already answered. */
export function MarketplaceCreateTask({ onPlanConfirmed }: { onPlanConfirmed: () => void }) {
  const queryClient = useQueryClient();
  const wallet = useWallet();
  const config = useConfig();
  const { taskId, setTaskId } = useCurrentTask();
  const agents = useAgents();
  const isPaying = useIsPaying();
  const currentTask = useTask(taskId);

  /** What is in the message box now. */
  const [input, setInput] = useState("");
  const [description, setDescription] = useState<string | null>(null);
  const [isCheckingClarity, setIsCheckingClarity] = useState(false);
  const [clarifyFailed, setClarifyFailed] = useState(false);
  const [questions, setQuestions] = useState<ClarifyQuestion[]>([]);
  /** A missing ID is not answered yet. An empty answer is a skipped question. */
  const [answers, setAnswers] = useState<ClarifyAnswers>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [budget, setBudget] = useState<string | null>(null);
  const [criteria, setCriteria] = useState("");
  const [deliveryMinutes, setDeliveryMinutes] = useState(DEFAULT_DELIVERY_MINUTES);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /** The task that this chat planned. */
  const [plannedId, setPlannedId] = useState<string | null>(null);
  const [isNewChat, setIsNewChat] = useState(false);
  const { isConfirmed: isPlanConfirmed, setIsConfirmed: setIsPlanConfirmed } =
    usePlanConfirmation(currentTask.data);

  const plan = useMutation({
    mutationFn: async (request: Omit<PlanTaskRequest, "signature" | "timestamp">) => {
      const timestamp = Date.now();
      const signature = await signMessage(config, {
        account: request.clientWallet,
        message: buildClientPlanMessage(request.clientWallet, timestamp),
      });
      return api.planTask({ ...request, signature, timestamp });
    },
    onSuccess: ({ task }) => {
      queryClient.setQueryData(taskQueryKey(task.id), task);
      setTaskId(task.id);
      setPlannedId(task.id);
      setIsNewChat(false);
    },
  });

  const allAgentsPrice = agents.data
    ?.reduce((total, agent) => total + BigInt(agent.priceUsdc), 0n)
    .toString();
  const isBusy = plan.isPending || isPaying || isCheckingClarity;

  const isPlanned = taskId !== null && plannedId === taskId;
  const isChatOpen = taskId === null || isNewChat || isPlanned;
  const answered = questions.filter((question) => answers[question.id] !== undefined);
  const question = questions.find((item) => answers[item.id] === undefined);
  const step = isPlanned
    ? "planned"
    : description === null
      ? "describe"
      : isCheckingClarity
        ? "checking"
        : question
          ? "question"
          : budget === null
            ? "budget"
            : "criteria";

  const endRef = useRef<HTMLDivElement>(null);
  const position = `${isChatOpen}:${step}:${question?.id ?? ""}`;
  const lastPosition = useRef(position);
  useEffect(() => {
    if (lastPosition.current === position) return;
    lastPosition.current = position;
    // Shows the newest message. A finished plan is long, so it starts at its top.
    if (step === "planned") document.getElementById("plan")?.scrollIntoView({ block: "start" });
    else endRef.current?.scrollIntoView({ block: "nearest" });
  }, [position, step]);

  function resetChat() {
    plan.reset();
    setInput("");
    setDescription(null);
    setClarifyFailed(false);
    setQuestions([]);
    setAnswers({});
    setSelected([]);
    setBudget(null);
    setCriteria("");
    setDeliveryMinutes(DEFAULT_DELIVERY_MINUTES);
    setIsConfirmed(false);
    setFormError(null);
    setPlannedId(null);
  }

  async function sendDescription(text: string) {
    if (isBusy || !text) return;
    setDescription(text);
    setInput("");
    setClarifyFailed(false);
    setIsCheckingClarity(true);
    try {
      const result = await clarifyTask({
        description: text,
        acceptanceCriteria: criteria.trim() || undefined,
      });
      // The backend can repeat an ID, so each question gets its own.
      setQuestions(
        result.needsClarification
          ? result.questions.map((item, index) => ({ ...item, id: `q${index + 1}` }))
          : []
      );
    } catch {
      // Clarify is optional. A missing LLM, network error, or 503 should not block planning.
      setClarifyFailed(true);
    } finally {
      setIsCheckingClarity(false);
    }
  }

  function changeDescription() {
    // Lines from old answers go away. Lines that the client typed stay.
    setCriteria(
      withoutLines(
        criteria,
        answered.map((item) => criterionOf(item, answers[item.id]))
      )
    );
    setIsConfirmed(false);
    setQuestions([]);
    setAnswers({});
    setSelected([]);
    setInput(description ?? "");
    setDescription(null);
    clearErrors();
  }

  function answer(item: ClarifyQuestion, text: string) {
    const line = criterionOf(item, text);
    if (line) {
      setCriteria([criteria.trimEnd(), line].filter(Boolean).join("\n"));
      // The client must confirm the list again after it changes.
      setIsConfirmed(false);
    }
    setAnswers({ ...answers, [item.id]: text });
    setSelected([]);
    setInput("");
  }

  function changeAnswer(item: ClarifyQuestion) {
    const { [item.id]: old, ...rest } = answers;
    setCriteria(withoutLines(criteria, [criterionOf(item, old)]));
    setIsConfirmed(false);
    setAnswers(rest);
    setSelected([]);
    setInput("");
    clearErrors();
  }

  function skipQuestions() {
    setAnswers({ ...Object.fromEntries(questions.map((item) => [item.id, ""])), ...answers });
    setSelected([]);
    setInput("");
  }

  function sendBudget(text: string) {
    if (!parseUsdcInput(text)) return setFormError(BUDGET_ERROR);
    setFormError(null);
    setBudget(text.trim());
    setInput("");
  }

  function changeBudget() {
    setInput(budget ?? "");
    setBudget(null);
    clearErrors();
  }

  function clearErrors() {
    plan.reset();
    setFormError(null);
  }

  function submitPlan() {
    if (isBusy) return;
    clearErrors();
    const budgetUsdc = parseUsdcInput(budget ?? "");
    if (!wallet.address) return setFormError("Connect your wallet first.");
    if (!description) return setFormError("Describe your task.");
    if (!budgetUsdc) return setFormError(BUDGET_ERROR);
    if (!criteria.trim()) return setFormError("Add at least one acceptance criterion.");
    if (!isConfirmed) return setFormError("Tick the box to confirm how the work will be judged.");

    plan.mutate({
      clientWallet: wallet.address,
      description: applyClarifications(description, "", answers, questions).description,
      budgetUsdc,
      acceptanceCriteria: criteria.trim(),
      deliveryMinutes,
    });
  }

  const isBudgetTooLow =
    plan.error instanceof ApiRequestError && plan.error.code === "BUDGET_TOO_LOW";
  const errorText = formError ?? (plan.error ? planErrorText(plan.error) : null);
  const canChange = !isPlanned && !isBusy;

  const planCard = currentTask.data ? (
    <AppMessage>
      <Bubble>
        {currentTask.data.fundTxHash
          ? "This is your current task. It is paid."
          : "Here is your plan. Check the list and press Confirm. Then you can pay."}
      </Bubble>
      <PlanSummary
        task={currentTask.data}
        agents={agents.data ?? []}
        connectedAddress={wallet.address}
        isFinalListAccepted={isPlanConfirmed}
        onFinalListAcceptedChange={(accepted) => {
          setIsPlanConfirmed(accepted);
          if (accepted) onPlanConfirmed();
        }}
      />
    </AppMessage>
  ) : null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <h2 className="sr-only">Create a task</h2>

      <section className="!mt-0">
        {agents.data?.length ? (
          <AgentCarousel agents={agents.data} />
        ) : (
          <div className="flex min-h-[240px] flex-col justify-center">
            {agents.isPending ? <Loading>Loading agents…</Loading> : null}
            {agents.error ? <ErrorMessage>{agents.error.message}</ErrorMessage> : null}
            {agents.data ? <Empty>The backend returned no agents.</Empty> : null}
          </div>
        )}
      </section>

      <div className="mx-auto max-w-3xl space-y-6">
        {currentTask.isLoading ? <Loading>Loading your current task…</Loading> : null}
        {taskId && currentTask.error ? (
          <div className="space-y-3">
            <ErrorMessage>{`Could not load the current task. ${currentTask.error.message}`}</ErrorMessage>
            <button type="button" className={SECONDARY_BUTTON} onClick={() => setTaskId(null)}>
              Clear current task
            </button>
          </div>
        ) : null}
        {isPlanned ? null : planCard}

        {isChatOpen ? (
          <div className="space-y-5" role="log" aria-label="Chat">
            {isNewChat ? (
              <Notice tone="info">
                You are starting a new task. Your current task stays until you sign a new plan.
              </Notice>
            ) : null}

            {step === "describe" ? (
              <div className={`${CARD} space-y-4`}>
                <h3 className="text-center text-xl font-semibold text-slate-50 sm:text-2xl">
                  What do you want to build?
                </h3>
                <Composer
                  label="What do you want to build?"
                  placeholder="Describe the website or app you need…"
                  rows={3}
                  value={input}
                  canSend={!isBusy && input.trim() !== ""}
                  onChange={setInput}
                  onSend={() => void sendDescription(input.trim())}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    className={SECONDARY_BUTTON}
                    onClick={() => setInput(EXAMPLE)}
                  >
                    Use an example: shoe store
                  </button>
                  <p className={HINT}>Planning is free and does not move USDC.</p>
                </div>
              </div>
            ) : (
              <>
                <AppMessage>
                  <Bubble>What do you want to build?</Bubble>
                </AppMessage>
                <UserMessage
                  changeLabel="Change what you want to build"
                  onChange={canChange ? changeDescription : undefined}
                >
                  {description ?? ""}
                </UserMessage>
              </>
            )}

            {step === "checking" ? (
              <AppMessage>
                <Loading>Checking if your request is clear…</Loading>
              </AppMessage>
            ) : null}
            {clarifyFailed && description !== null ? (
              <AppMessage>
                <Notice tone="warning">
                  Follow-up questions are not available right now. You can still plan your task.
                </Notice>
              </AppMessage>
            ) : null}

            {answered.map((item) => (
              <div key={item.id} className="space-y-5">
                <AppMessage>
                  <Bubble>{item.question}</Bubble>
                </AppMessage>
                <UserMessage
                  changeLabel={`Change your answer to: ${item.question}`}
                  onChange={canChange ? () => changeAnswer(item) : undefined}
                >
                  {answers[item.id] || "Skipped"}
                </UserMessage>
              </div>
            ))}

            {step === "question" && question ? (
              <>
                <AppMessage>
                  <Bubble>{question.question}</Bubble>
                  <p className={HINT}>
                    Question {answered.length + 1} of {questions.length} ·{" "}
                    {question.multiSelect ? "Pick one or more, then press Send" : "Pick one"}, or
                    type your own answer
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {question.options.map((option, index) => {
                      const isSelected = selected.includes(option.title);
                      return (
                        <button
                          key={index}
                          type="button"
                          aria-pressed={question.multiSelect ? isSelected : undefined}
                          disabled={isBusy}
                          className={`min-w-0 break-words rounded-xl border p-3 text-left text-sm transition disabled:opacity-50 ${
                            isSelected
                              ? "border-cyan-400 bg-cyan-950"
                              : "border-slate-700 bg-slate-900 hover:border-cyan-500"
                          }`}
                          onClick={() => {
                            if (!question.multiSelect) return answer(question, option.title);
                            setSelected(
                              isSelected
                                ? selected.filter((title) => title !== option.title)
                                : [...selected, option.title]
                            );
                          }}
                        >
                          <span className="block font-medium text-slate-100">
                            {isSelected ? "✓ " : ""}
                            {option.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-400">
                            {option.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </AppMessage>
                <Composer
                  label="Your own answer"
                  placeholder="Or type your own answer…"
                  rows={1}
                  value={input}
                  canSend={!isBusy && (input.trim() !== "" || selected.length > 0)}
                  onChange={setInput}
                  onSend={() => answer(question, composeClarifyAnswer(selected, input.trim()))}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={SECONDARY_BUTTON}
                    disabled={isBusy}
                    onClick={() => answer(question, "")}
                  >
                    Skip this question
                  </button>
                  {questions.length - answered.length > 1 ? (
                    <button
                      type="button"
                      className={SECONDARY_BUTTON}
                      disabled={isBusy}
                      onClick={skipQuestions}
                    >
                      Skip all questions
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}

            {step === "budget" ||
            step === "criteria" ||
            (step === "planned" && budget !== null) ? (
              <AppMessage>
                <Bubble>What is your budget in USDC?</Bubble>
                {step === "budget" ? (
                  <>
                    {allAgentsPrice && agents.data?.length ? (
                      <p className={HINT}>
                        Hiring all {agents.data.length} agents costs{" "}
                        {formatUsdcPrice(allAgentsPrice)}.
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      {BUDGET_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={SECONDARY_BUTTON}
                          disabled={isBusy}
                          onClick={() => sendBudget(preset)}
                        >
                          {preset} USDC
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </AppMessage>
            ) : null}
            {step === "budget" ? (
              <>
                <Composer
                  label="Budget in USDC"
                  placeholder="Or type an amount, for example 0.5"
                  rows={1}
                  isNumber
                  value={input}
                  canSend={!isBusy && input.trim() !== ""}
                  onChange={setInput}
                  onSend={() => sendBudget(input)}
                />
                {formError ? <ErrorMessage>{formError}</ErrorMessage> : null}
              </>
            ) : null}
            {budget !== null && step !== "question" ? (
              <UserMessage
                changeLabel="Change your budget"
                onChange={canChange ? changeBudget : undefined}
              >
                {`${budget} USDC`}
              </UserMessage>
            ) : null}

            {step === "criteria" ? (
              <AppMessage>
                <Bubble>
                  {answered.some((item) => answers[item.id])
                    ? "How will you check the work? I added your answers. You can edit the list."
                    : "How will you check the work? Write one check per line."}
                </Bubble>
                <fieldset disabled={isBusy} className={`${CARD} min-w-0 space-y-4`}>
                  <div>
                    <label className={LABEL} htmlFor="task-criteria">
                      Acceptance criteria, one per line
                    </label>
                    <textarea
                      id="task-criteria"
                      className={FIELD}
                      rows={5}
                      placeholder={
                        "Example:\nThe store shows products with prices\nI can add a product to the cart"
                      }
                      value={criteria}
                      onChange={(event) => {
                        setCriteria(event.target.value);
                        // The client must confirm the list again after changing it.
                        setIsConfirmed(false);
                      }}
                    />
                  </div>
                  <DeadlinePicker value={deliveryMinutes} onChange={setDeliveryMinutes} />
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-700 bg-slate-950/50 p-3 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-5 w-5 shrink-0 accent-cyan-400"
                      checked={isConfirmed}
                      onChange={(event) => setIsConfirmed(event.target.checked)}
                    />
                    Your work will be judged only by this list
                  </label>
                  <button
                    type="button"
                    className={`${PRIMARY_BUTTON} w-full sm:w-auto`}
                    onClick={submitPlan}
                  >
                    {plan.isPending ? "Working…" : "Sign and plan task"}
                  </button>
                  <p className={HINT}>
                    Your wallet asks for a signature. Planning is free and does not move USDC.
                    {taskId ? " A new plan replaces the current task on this screen." : ""}
                  </p>
                </fieldset>
                {plan.isPending ? (
                  <Loading>Sign in your wallet, then wait for the backend to make the plan…</Loading>
                ) : null}
                {errorText ? <ErrorMessage>{errorText}</ErrorMessage> : null}
                {isBudgetTooLow ? (
                  <button type="button" className={SECONDARY_BUTTON} onClick={changeBudget}>
                    Change budget
                  </button>
                ) : null}
              </AppMessage>
            ) : null}
            <div ref={endRef} />
          </div>
        ) : null}

        {isPlanned ? planCard : null}

        {taskId && (isPlanned || !isNewChat) ? (
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={isBusy}
            onClick={() => {
              resetChat();
              setIsNewChat(true);
            }}
          >
            Start a new task
          </button>
        ) : null}
        {taskId && isNewChat ? (
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={isBusy}
            onClick={() => {
              resetChat();
              setIsNewChat(false);
            }}
          >
            Cancel and keep my current task
          </button>
        ) : null}

        {agents.data?.length ? (
          <details className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3">
            <summary className="cursor-pointer text-sm text-slate-300">
              See all {agents.data.length} agents as a list
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {agents.data.map((agent) => (
                <AgentCard key={agent.id} agent={agent} />
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </div>
  );
}
