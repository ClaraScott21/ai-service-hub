import { useEffect, useState } from "react";

// \u00a0 is a space that does not break, so "No" stays with the word after it.
const TITLE = "No tech\u00a0skills? No\u00a0prompts? No\u00a0problem.";
const LINES = [
  "Just tell us what you want.",
  "AI agents build it for you.",
  "Your payment waits safely in escrow until you approve.",
];
const FULL_LENGTH = [TITLE, ...LINES].join("").length;
const TYPE_MS = 32;

/** Counts up to the full text. With reduced motion, the full text shows at once. */
function useTypedLength(): number {
  const [length, setLength] = useState(0);
  useEffect(() => {
    const setting = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      setLength((current) => {
        if (setting.matches || current >= FULL_LENGTH) {
          clearInterval(timer);
          return FULL_LENGTH;
        }
        return current + 1;
      });
    }, TYPE_MS);
    if (setting.matches) {
      clearInterval(timer);
      setLength(FULL_LENGTH);
    }
    return () => clearInterval(timer);
  }, []);
  return length;
}

/** The untyped part is invisible but keeps its space, so nothing on the page jumps. */
function TypedLine({ text, typed, hasCaret }: { text: string; typed: number; hasCaret: boolean }) {
  const count = Math.max(0, Math.min(text.length, typed));
  return (
    <span className="block">
      {text.slice(0, count)}
      {hasCaret ? <span className="landing-caret" /> : null}
      <span className="invisible">{text.slice(count)}</span>
    </span>
  );
}

export function Greeting() {
  const typed = useTypedLength();
  let start = 0;
  const lines = [TITLE, ...LINES].map((text, index) => {
    const from = start;
    start += text.length;
    const isLast = index === LINES.length;
    const hasCaret = typed >= from && (isLast || typed < start);
    return <TypedLine key={text} text={text} typed={typed - from} hasCaret={hasCaret} />;
  });

  return (
    <div>
      {/* Screen readers get the full text once, not letter by letter. */}
      <h1 className="sr-only">{TITLE}</h1>
      <p className="sr-only">{LINES.join(" ")}</p>
      <div aria-hidden="true">
        <div className="text-4xl font-semibold leading-tight tracking-tight text-slate-50 sm:text-5xl">
          {lines[0]}
        </div>
        <div className="mt-4 text-xl leading-relaxed text-slate-300 sm:text-2xl">
          {lines.slice(1)}
        </div>
      </div>
    </div>
  );
}
