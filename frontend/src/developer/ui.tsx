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
  PRIMARY_BUTTON,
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

/** The only place that asks for the "view" signature. Nothing is signed before the click. */
export function SignPrompt({ data, agentIds }: { data: DeveloperData; agentIds: string[] }) {
  const { signing } = data;
  const unsigned = agentIds.filter((id) => !signing.isSigned(id));
  if (unsigned.length === 0 && !signing.isPending) return null;
  const isUpdate = !unsigned.some(signing.isHidden);
  return (
    <div className={`${CARD} space-y-3`}>
      <p className="text-sm text-slate-300">
        {isUpdate
          ? "Your signature is older than 5 minutes, so the private details below are not updated any more."
          : "Jobs of your agents and their webhook URLs are private. Sign to prove that this wallet owns the agents."}{" "}
        {unsigned.length > 1
          ? `MetaMask asks ${unsigned.length} times, once for each agent. It is free.`
          : "MetaMask asks one time. It is free."}
      </p>
      <button
        type="button"
        className={isUpdate ? SECONDARY_BUTTON : PRIMARY_BUTTON}
        disabled={signing.isPending || !signing.isWalletReady}
        onClick={() => signing.sign(unsigned)}
      >
        {signing.isPending
          ? "Check your wallet…"
          : isUpdate
            ? "Sign again to update"
            : "Sign to view private details"}
      </button>
      {signing.error ? (
        <ErrorMessage>
          {`Not signed. ${paymentErrorText(signing.error)} Click the button to try again.`}
        </ErrorMessage>
      ) : null}
    </div>
  );
}

/** Text for an empty list. It never says "none" when some jobs are still hidden. */
export function emptyText(data: DeveloperData, name: "jobs" | "disputes"): string {
  if (data.isLoadingAgentJobs) return `Looking for ${name}…`;
  if (data.isWaitingForSignature) {
    return `No public ${name} for this wallet. Sign to look for ${name} of your agents.`;
  }
  return name === "jobs" ? "No jobs yet." : "No disputes.";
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
  if (data.isWaitingForSignature) {
    return (
      <p className="text-xs text-slate-400">
        Jobs that only used your agents are not shown or counted until you sign.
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
