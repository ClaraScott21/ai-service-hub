import type { ReactNode } from "react";

/** Shared look for the client pages and the developer portal. Change colors and spacing here. */
export const CARD = "rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5";
export const LINK = "text-cyan-300 underline underline-offset-2 hover:text-cyan-200";
export const FIELD =
  "mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/80 p-3 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/30 disabled:opacity-60 sm:text-sm";
export const LABEL = "block text-sm font-medium text-slate-200";
export const HINT = "text-xs font-normal leading-relaxed text-slate-400";
export const H3 = "text-lg font-semibold text-slate-50";

const BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50";
/** The main action on a page. */
export const PRIMARY_BUTTON = `${BUTTON} bg-cyan-400 font-semibold text-slate-950 enabled:hover:bg-cyan-300`;
/** Same look for links, because :enabled does not match a link. */
export const PRIMARY_LINK = `${BUTTON} bg-cyan-400 font-semibold text-slate-950 hover:bg-cyan-300`;
export const SECONDARY_BUTTON = `${BUTTON} border border-slate-700 bg-slate-900 font-medium text-slate-200 enabled:hover:border-slate-500 enabled:hover:bg-slate-800`;
/** Pays the agent. */
export const SUCCESS_BUTTON = `${BUTTON} bg-emerald-400 font-semibold text-slate-950 enabled:hover:bg-emerald-300`;
/** Costs money or starts a conflict, such as a dispute. */
export const WARNING_BUTTON = `${BUTTON} bg-amber-300 font-semibold text-slate-950 enabled:hover:bg-amber-200`;
export const DANGER_BUTTON = `${BUTTON} bg-rose-400 font-semibold text-slate-950 enabled:hover:bg-rose-300`;

export type Tone = "neutral" | "info" | "review" | "success" | "warning" | "danger";

const BADGE_TONE: Record<Tone, string> = {
  neutral: "border-slate-700 bg-slate-800 text-slate-300",
  info: "border-sky-800 bg-sky-950 text-sky-300",
  review: "border-violet-800 bg-violet-950 text-violet-300",
  success: "border-emerald-800 bg-emerald-950 text-emerald-300",
  warning: "border-amber-800 bg-amber-950 text-amber-300",
  danger: "border-rose-800 bg-rose-950 text-rose-300",
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-block shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE_TONE[tone]}`}
    >
      {children}
    </span>
  );
}

const NOTICE_TONE: Record<Tone, string> = {
  neutral: "border-slate-700 bg-slate-900/60 text-slate-300",
  info: "border-sky-800 bg-sky-950/40 text-sky-200",
  review: "border-violet-800 bg-violet-950/40 text-violet-200",
  success: "border-emerald-800 bg-emerald-950/40 text-emerald-200",
  warning: "border-amber-800 bg-amber-950/40 text-amber-200",
  danger: "border-rose-800 bg-rose-950/40 text-rose-200",
};

const NOTICE_ICON: Record<Tone, string> = {
  neutral: "i",
  info: "i",
  review: "i",
  success: "✓",
  warning: "!",
  danger: "!",
};

/** A message box. The icon helps people who cannot see the color. */
export function Notice({
  tone,
  role,
  children,
}: {
  tone: Tone;
  role?: "status" | "alert";
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${NOTICE_TONE[tone]}`}
      role={role}
    >
      <span
        aria-hidden="true"
        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold"
      >
        {NOTICE_ICON[tone]}
      </span>
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-sm text-slate-300" role="status">
      <span
        aria-hidden="true"
        className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-slate-600 border-t-cyan-300 motion-reduce:animate-none"
      />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-700 px-4 py-8 text-center text-sm text-slate-400">
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="break-words text-2xl font-semibold text-slate-50">{title}</h2>
        {subtitle ? <p className="mt-1 text-sm text-slate-400">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}
