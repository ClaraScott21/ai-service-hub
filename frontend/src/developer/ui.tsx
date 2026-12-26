import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Address } from "@shared/types";
import { CHAIN_CONFIG, EscrowTaskStatus } from "@shared/types";
import { ErrorMessage } from "../components/ErrorMessage";
import {
  Badge,
  CARD,
  Empty,
  LINK,
  Loading,
  Notice,
  PageHeader,
  SECONDARY_BUTTON,
  type Tone,
} from "../components/ui";
import { sameAddress } from "../lib/escrowTask";
import { paymentErrorText } from "../lib/payment";
import type { DeveloperData } from "./useDeveloperData";

export { CARD, Empty, LINK, PageHeader, SECONDARY_BUTTON };

export const STATUS_TEXT: Record<EscrowTaskStatus, string> = {
  [EscrowTaskStatus.None]: "None",
  [EscrowTaskStatus.Funded]: "In progress",
  [EscrowTaskStatus.Submitted]: "In review",
  [EscrowTaskStatus.Disputed]: "Disputed",
  [EscrowTaskStatus.Released]: "Paid",
  [EscrowTaskStatus.Refunded]: "Refunded",
};

const STATUS_TONE: Record<EscrowTaskStatus, Tone> = {
  [EscrowTaskStatus.None]: "neutral",
  [EscrowTaskStatus.Funded]: "info",
  [EscrowTaskStatus.Submitted]: "review",
  [EscrowTaskStatus.Disputed]: "warning",
  [EscrowTaskStatus.Released]: "success",
  [EscrowTaskStatus.Refunded]: "neutral",
};

export function StatusBadge({ status }: { status: EscrowTaskStatus }) {
  return (
    <Badge tone={STATUS_TONE[status] ?? "neutral"}>
      {STATUS_TEXT[status] ?? `Unknown (${status})`}
    </Badge>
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

export function PaymentWarning({ wallet }: { wallet: Address }) {
  return (
    <Notice tone="warning">
      {sameAddress(wallet, CHAIN_CONFIG.demoWallets.agent)
        ? "This is the demo agent wallet. Payments for all agents currently go here."
        : "Payments currently go to the demo agent wallet, not yours."}
    </Notice>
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
        <div className={CARD}>
          <Loading>Loading {name}…</Loading>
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
    return <Loading>Loading agent details…</Loading>;
  }
  const unknown = data.jobs.filter((job) => !job.agents).length;
  if (unknown === 0) return null;
  return (
    <p className="text-xs text-slate-400">
      {unknown === 1 ? "1 job has" : `${unknown} jobs have`} no agent details in this backend.
    </p>
  );
}
