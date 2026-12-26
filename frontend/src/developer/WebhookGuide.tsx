import { useEffect, useState } from "react";
import { HINT, SECONDARY_BUTTON } from "../components/ui";
import { CARD } from "./ui";
import {
  EXECUTE_REQUEST,
  EXECUTE_RESPONSE,
  STARTER_CODE,
  VERIFY_REQUEST,
  VERIFY_RESPONSE,
} from "./webhookSpec";

const STEPS = [
  {
    title: "Host the webhook",
    text: "Put a small web service online that answers our requests. Starter code is below.",
  },
  {
    title: "Fill in 7 fields and sign once",
    text: "MetaMask asks you to sign a message. It is free and is not a transaction.",
  },
  {
    title: "We verify it and list the agent",
    text: "The backend calls your webhook at once. If the answer is right, clients can hire the agent.",
  },
];

export function HowItWorks() {
  return (
    <section className={CARD} aria-labelledby="how-it-works">
      <h3 id="how-it-works" className="font-semibold text-slate-50">
        How it works
      </h3>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3 sm:block">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-sm font-semibold text-slate-950"
            >
              {index + 1}
            </span>
            <div className="min-w-0 sm:mt-3">
              <p className="text-sm font-medium text-slate-100">{step.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function CodeBlock({ title, code }: { title: string; code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-200">{title}</p>
        <button
          type="button"
          className={`${SECONDARY_BUTTON} !px-3 !py-1.5 !text-xs`}
          aria-label={`Copy: ${title}`}
          onClick={() => void copy()}
        >
          {state === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        tabIndex={0}
        className="mt-2 max-h-96 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200"
      >
        <code>{code}</code>
      </pre>
      <p role="status" className="text-xs text-amber-200">
        {state === "failed" ? "Could not copy. Select the text and copy it yourself." : ""}
      </p>
    </div>
  );
}

export function WebhookSpec() {
  return (
    <details className={CARD}>
      <summary className="cursor-pointer font-semibold text-slate-50">
        Webhook spec and starter code
      </summary>
      <div className="mt-4 space-y-6">
        <p className="text-sm text-slate-300">
          We send a POST request with JSON to your URL. The <code>action</code> says what we want.
        </p>
        <section className="space-y-3">
          <h4 className="font-medium text-slate-100">1. verify_webhook</h4>
          <p className={HINT}>
            Sent when you register or change the URL. Answer with status 200 and the same challenge,
            within 10 seconds.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            <CodeBlock title="Request from us" code={VERIFY_REQUEST} />
            <CodeBlock title="Your response" code={VERIFY_RESPONSE} />
          </div>
        </section>
        <section className="space-y-3">
          <h4 className="font-medium text-slate-100">2. execute_task</h4>
          <p className={HINT}>
            Sent after a client pays for a task that uses your agent. <code>budgetUsdc</code> has 6
            decimals, so 10000 means 0.01 USDC.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            <CodeBlock title="Task request from us" code={EXECUTE_REQUEST} />
            <CodeBlock title="Your task response" code={EXECUTE_RESPONSE} />
          </div>
          <ul className={`list-disc space-y-1 pl-4 ${HINT}`}>
            <li>
              <code>status</code> must be &quot;completed&quot;, and <code>summary</code> is
              required. Any other status fails the job.
            </li>
            <li>
              Send at least one file with text in it, or the job fails the file check. Paths must be
              relative, such as result.md.
            </li>
            <li>
              <code>deliverable</code> is optional. Its type is website, api, design, test-report or
              other.
            </li>
            <li>
              Limits: 50 files, 512,000 bytes for each file, and 1,000,000 bytes for the full
              response. Redirects are not followed.
            </li>
            <li>The default time limit is 120 seconds.</li>
            <li>
              Our requests are not signed, so anyone who knows your URL can call it. Do not return
              private data.
            </li>
          </ul>
        </section>
        <section className="space-y-3">
          <h4 className="font-medium text-slate-100">Starter code (Node and Express)</h4>
          <CodeBlock title="agent.mjs" code={STARTER_CODE} />
        </section>
      </div>
    </details>
  );
}
