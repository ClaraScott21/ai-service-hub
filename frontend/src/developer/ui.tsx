import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Address } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus } from "@shared/types";
import { ErrorMessage } from "../components/ErrorMessage";
import { sameAddress } from "../lib/escrowTask";
import { paymentErrorText } from "../lib/payment";
import type { DeveloperData } from "./useDeveloperData";

export const CARD = "rounded-xl border border-slate-800 bg-slate-900/60 p-5";
export const LINK = "text-violet-300 underline-offset-2 hover:underline";
export const PRIMARY_BUTTON =
  "inline-block rounded-lg bg-violet-400 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-violet-300 disabled:opacity-50";
export const SECONDARY_BUTTON =
  "inline-block rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50";

export const STATUS_TEXT: Record<EscrowTaskStatus, string> = {
  [EscrowTaskStatus.None]: "None",
  [EscrowTaskStatus.Funded]: "In progress",
  [EscrowTaskStatus.Submitted]: "In review",
  [EscrowTaskStatus.Disputed]: "Disputed",
  [EscrowTaskStatus.Released]: "Paid",
  [EscrowTaskStatus.Refunded]: "Refunded",
};

const STATUS_COLOR: Record<EscrowTaskStatus, string> = {
  [EscrowTaskStatus.None]: "bg-slate-800 text-slate-300",
  [EscrowTaskStatus.Funded]: "bg-sky-950 text-sky-300",
  [EscrowTaskStatus.Submitted]: "bg-violet-950 text-violet-300",
  [EscrowTaskStatus.Disputed]: "bg-amber-950 text-amber-300",
  [EscrowTaskStatus.Released]: "bg-emerald-950 text-emerald-300",
  [EscrowTaskStatus.Refunded]: "bg-rose-950 text-rose-300",
};

export function StatusBadge({ status }: { status: EscrowTaskStatus }) {
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_COLOR[status] ?? STATUS_COLOR[EscrowTaskStatus.None]}`}
    >
      {STATUS_TEXT[status] ?? `Unknown (${status})`}
    </span>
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
        <h2 className="break-words text-2xl font-semibold">{title}</h2>
        {subtitle ? <p className="mt-1 text-sm text-slate-400">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={CARD}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
      {children}
    </div>
  );
}

export function PaymentWarning({ wallet }: { wallet: Address }) {
  return (
    <p className="rounded-xl border border-amber-800 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
      {sameAddress(wallet, CHAIN_CONFIG.demoWallets.agent)
        ? "This is the demo agent wallet. Payments for all agents currently go here."
        : "Payments currently go to the demo agent wallet, not yours."}
    </p>
  );
}

/** Loading and error states. Old data stays visible when only an update failed. */
export function QueryState({
  query,
  name,
  children,
}: {
  query: Pick<UseQueryResult, "data" | "error" | "isFetching" | "refetch">;
  name: string;
  children: ReactNode;
}) {
  const hasData = query.data !== undefined;
  return (
    <>
      {query.error ? (
        <div className="space-y-2">
          <ErrorMessage>
            {`${hasData ? `Could not update ${name}. This is the last known data.` : `Could not load ${name}.`} ${paymentErrorText(query.error)}`}
          </ErrorMessage>
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? "Trying…" : "Try again"}
          </button>
        </div>
      ) : null}
      {hasData ? children : null}
      {!hasData && !query.error ? (
        <div className={`${CARD} animate-pulse text-sm text-slate-400`} role="status">
          Loading {name}…
        </div>
      ) : null}
    </>
  );
}

/** Says when jobs of the wallet's agents are still loading, or could not load. */
export function JobsNote({ data }: { data: DeveloperData }) {
  if (data.agentJobsError) {
    return (
      <ErrorMessage>
        {`Could not load all jobs of your agents, so some can be missing. ${paymentErrorText(data.agentJobsError)}`}
      </ErrorMessage>
    );
  }
  if (data.isLoadingAgentJobs || data.isLoadingRecords) {
    return (
      <p className="text-xs text-slate-400" role="status">
        Loading agent details…
      </p>
    );
  }
  const unknown = data.jobs.filter((job) => !job.agents).length;
  if (unknown === 0) return null;
  return (
    <p className="text-xs text-slate-400">
      {unknown === 1 ? "1 job has" : `${unknown} jobs have`} no agent details in this backend.
    </p>
  );
}
