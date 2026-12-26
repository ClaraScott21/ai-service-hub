import { useEffect, useMemo, useState } from "react";
import type { ClarifyAnswers, ClarifyQuestion } from "../lib/clarifyApi";
import {
  optionTitles,
  parseClarifyAnswer,
  setClarifyCustomAnswer,
  toggleClarifyOption,
} from "../lib/promptClarifier";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function SparkleIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
      <path
        fill="currentColor"
        d="M10 1.5 11.4 6l4.6 1.4L11.4 8.8 10 13.3 8.6 8.8 4 7.4 8.6 6 10 1.5Zm6.2 9.2.8 2.5 2.5.8-2.5.8-.8 2.5-.8-2.5-2.5-.8 2.5-.8.8-2.5ZM4.2 12.2l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Z"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
      <path
        fill="currentColor"
        d="M7.7 13.3 4.4 10l-1.3 1.3 4.6 4.6 9.2-9.2L15.6 5.4 7.7 13.3Z"
      />
    </svg>
  );
}

export function ClarifyQuestionsPanel({
  questions,
  answers,
  onAnswerChange,
  onApply,
  onSkip,
}: {
  questions: ClarifyQuestion[];
  answers: ClarifyAnswers;
  onAnswerChange: (id: string, value: string) => void;
  onApply: () => void;
  onSkip: () => void;
}) {
  const [step, setStep] = useState(0);
  const [otherOpen, setOtherOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState("");
  const questionsKey = questions.map((question) => `${question.id}:${question.question}`).join("|");

  const total = questions.length;
  const current = questions[Math.min(step, Math.max(total - 1, 0))];
  const isLast = step >= total - 1;
  const progress = total === 0 ? 0 : ((step + 1) / total) * 100;
  const suggestions = current ? optionTitles(current) : [];

  const parsed = useMemo(() => {
    if (!current) return { selected: [] as string[], custom: "" };
    return parseClarifyAnswer(answers[current.id] ?? "", optionTitles(current));
  }, [answers, current]);

  useEffect(() => {
    setStep(0);
  }, [questionsKey]);

  useEffect(() => {
    if (!current) {
      setOtherOpen(false);
      setCustomDraft("");
      return;
    }
    const nextCustom = parseClarifyAnswer(answers[current.id] ?? "", optionTitles(current)).custom;
    setCustomDraft(nextCustom);
    setOtherOpen(Boolean(nextCustom.trim()));
    // Reset the Other draft only when landing on a question, so typing spaces is not trimmed away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, questionsKey]);

  if (!current) return null;

  const selectHint = current.multiSelect ? "Select all that apply" : "Pick one";

  function goNext() {
    if (isLast) {
      onApply();
      return;
    }
    setStep((value) => Math.min(value + 1, total - 1));
  }

  return (
    <section className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-950/80 shadow-xl">
      <div className="h-1.5 bg-slate-800">
        <div
          className="h-full bg-cyan-400 transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={step + 1}
          aria-label={`Question ${step + 1} of ${total}`}
        />
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
            <SparkleIcon />
            Clarify before planning
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-300">
            Question {step + 1} of {total}
          </span>
        </div>

        <div>
          <h4 className="text-lg font-semibold text-slate-50">{current.question}</h4>
          <p className="mt-1 text-sm text-slate-400">{selectHint}</p>
        </div>

        <div className="space-y-2" role={current.multiSelect ? "group" : "radiogroup"}>
          {current.options.map((option, index) => {
            const selected = parsed.selected.some(
              (item) => item.toLowerCase() === option.title.toLowerCase()
            );
            return (
              <button
                key={option.title}
                type="button"
                aria-pressed={selected}
                className={`flex w-full min-w-0 items-start gap-3 rounded-xl border p-3 text-left transition ${
                  selected
                    ? "border-cyan-400 bg-cyan-500/10 shadow-[0_0_0_1px_rgba(34,211,238,0.35)]"
                    : "border-slate-800 bg-slate-900/80 hover:border-cyan-500/50 hover:shadow-[0_0_18px_rgba(34,211,238,0.12)]"
                }`}
                onClick={() =>
                  onAnswerChange(
                    current.id,
                    toggleClarifyOption(
                      answers[current.id] ?? "",
                      option.title,
                      suggestions,
                      current.multiSelect
                    )
                  )
                }
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${
                    selected ? "bg-cyan-400 text-slate-950" : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {LETTERS[index] ?? index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-100">{option.title}</span>
                  {option.description ? (
                    <span className="mt-0.5 block text-xs text-slate-400">{option.description}</span>
                  ) : null}
                </span>
                {selected ? (
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                    <CheckIcon />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm text-slate-300"
            onClick={() => setOtherOpen((open) => !open)}
            aria-expanded={otherOpen}
          >
            <span>Other (type your own)</span>
            <span className="text-xs text-slate-500">{otherOpen ? "Hide" : "Add"}</span>
          </button>
          {otherOpen ? (
            <div className="border-t border-slate-800 px-3 py-3">
              <input
                className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/30"
                value={customDraft}
                placeholder="Type your own answer"
                onChange={(event) => {
                  const nextCustom = event.target.value;
                  setCustomDraft(nextCustom);
                  onAnswerChange(
                    current.id,
                    setClarifyCustomAnswer(
                      answers[current.id] ?? "",
                      suggestions,
                      nextCustom,
                      current.multiSelect
                    )
                  );
                }}
              />
            </div>
          ) : null}
        </div>

        {questions.some((question) => (answers[question.id] ?? "").trim()) ? (
          <div className="flex min-w-0 max-w-full flex-wrap gap-2">
            {questions.map((question, index) => {
              const value = (answers[question.id] ?? "").trim();
              if (!value) return null;
              return (
                <span
                  key={question.id}
                  className="max-w-full break-words rounded-2xl border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300"
                  title={value}
                >
                  Q{index + 1}: {value}
                </span>
              );
            })}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {step > 0 ? (
              <button
                type="button"
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500"
                onClick={() => setStep((value) => Math.max(value - 1, 0))}
              >
                Back
              </button>
            ) : null}
            <button
              type="button"
              className="rounded-xl px-3 py-2 text-sm text-slate-400 underline-offset-2 transition hover:text-slate-200 hover:underline"
              onClick={onSkip}
            >
              Skip & plan anyway
            </button>
          </div>
          <button
            type="button"
            className="rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
            onClick={goNext}
          >
            {isLast ? "Apply & sign to plan" : "Next →"}
          </button>
        </div>
      </div>
    </section>
  );
}
