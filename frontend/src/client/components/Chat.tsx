import type { FormEvent, ReactNode } from "react";
import { FIELD, PRIMARY_BUTTON } from "../../components/ui";

/** A message from the app. The questions in it come from the backend or are fixed text. */
export function AppMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-xs font-bold text-slate-950 sm:flex"
      >
        AT
      </span>
      <span className="sr-only">AgentTrust: </span>
      <div className="min-w-0 flex-1 space-y-3">{children}</div>
    </div>
  );
}

export function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="w-fit max-w-full whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm border border-slate-800 bg-slate-900 px-4 py-3 text-sm leading-relaxed text-slate-100">
      {children}
    </div>
  );
}

export function UserMessage({
  children,
  changeLabel,
  onChange,
}: {
  children: string;
  /** Tells screen readers what the button changes. */
  changeLabel: string;
  /** Leave out when the answer can no longer change. */
  onChange?: () => void;
}) {
  return (
    <div className="flex flex-col items-end gap-1 pl-8 sm:pl-16">
      <span className="sr-only">You: </span>
      <div className="max-w-full whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-cyan-900 px-4 py-3 text-sm leading-relaxed text-cyan-50">
        {children}
      </div>
      {onChange ? (
        <button
          type="button"
          aria-label={changeLabel}
          className="rounded px-2 py-1 text-xs text-slate-400 underline underline-offset-2 hover:text-slate-200 disabled:opacity-50"
          onClick={onChange}
        >
          Change
        </button>
      ) : null}
    </div>
  );
}

/** The message box. Enter sends, Shift+Enter makes a new line. */
export function Composer({
  label,
  placeholder,
  value,
  rows,
  isNumber,
  canSend,
  onChange,
  onSend,
}: {
  label: string;
  placeholder: string;
  value: string;
  rows: number;
  isNumber?: boolean;
  canSend: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
}) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (canSend) onSend();
  }
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <textarea
        id="chat-message"
        aria-label={label}
        className={`${FIELD} !mt-0 min-w-0 resize-y sm:flex-1`}
        rows={rows}
        inputMode={isNumber ? "decimal" : undefined}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // isComposing: Enter can also pick a word in some keyboards.
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (canSend) onSend();
        }}
      />
      <button type="submit" className={PRIMARY_BUTTON} disabled={!canSend}>
        Send
      </button>
    </form>
  );
}
