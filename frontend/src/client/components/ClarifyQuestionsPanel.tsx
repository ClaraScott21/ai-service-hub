import type { ClarifyAnswers, ClarifyQuestion } from "../lib/promptClarifier";

function toggleSuggestion(current: string, suggestion: string): string {
  const parts = current
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const exists = parts.some((part) => part.toLowerCase() === suggestion.toLowerCase());
  const next = exists
    ? parts.filter((part) => part.toLowerCase() !== suggestion.toLowerCase())
    : [...parts, suggestion];
  return next.join(", ");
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
  return (
    <section className="space-y-4 rounded border border-cyan-800 bg-slate-950 p-4">
      <div>
        <h4 className="font-medium text-cyan-300">A few quick questions</h4>
        <p className="mt-1 text-sm text-slate-300">
          Your prompt has a few open details—answer these quick questions so the AI agents and
          Kleros pass rules are crystal clear
        </p>
      </div>

      <div className="space-y-4">
        {questions.map((question) => {
          const value = answers[question.id] ?? "";
          return (
            <div key={question.id} className="space-y-2">
              <p className="text-sm font-medium">{question.question}</p>
              <div className="flex flex-wrap gap-2">
                {question.suggestions.map((suggestion) => {
                  const selected = value
                    .split(",")
                    .map((part) => part.trim().toLowerCase())
                    .includes(suggestion.toLowerCase());
                  return (
                    <button
                      key={suggestion}
                      type="button"
                      className={`rounded px-2 py-1 text-xs ${
                        selected
                          ? "bg-cyan-500 text-slate-950"
                          : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                      }`}
                      onClick={() => onAnswerChange(question.id, toggleSuggestion(value, suggestion))}
                    >
                      {suggestion}
                    </button>
                  );
                })}
              </div>
              <input
                className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-sm"
                value={value}
                placeholder={question.placeholder}
                onChange={(event) => onAnswerChange(question.id, event.target.value)}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded bg-cyan-500 px-4 py-2 font-medium text-slate-950"
          onClick={onApply}
        >
          Apply answers & Plan task
        </button>
        <button
          type="button"
          className="rounded bg-slate-800 px-4 py-2 text-sm text-slate-200"
          onClick={onSkip}
        >
          Skip & plan anyway
        </button>
      </div>
    </section>
  );
}
