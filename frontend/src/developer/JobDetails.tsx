import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { AgentMessage, Subtask, TaskRecord } from "@shared/types";
import { ErrorMessage } from "../components/ErrorMessage";
import { ExplorerLink } from "../components/ExplorerLink";
import { Badge, Loading, Notice } from "../components/ui";
import { SUBTASK_STATUS } from "../client/lib/taskStatus";
import { klerosCaseUrl, readEscrowEvents, rulingText } from "../lib/escrowTask";
import { formatUsdcPrice } from "../lib/format";
import { paymentErrorText } from "../lib/payment";
import { arbitrumClient } from "../lib/sendTx";
import { CARD, Empty, LINK, PageHeader, QueryState, StatusBadge } from "./ui";
import {
  backendTaskId,
  isDisputed,
  isOpenDispute,
  type DeveloperData,
  type Job,
} from "./useDeveloperData";

const EVENT_TEXT: Record<string, string> = {
  TaskCreated: "Client paid into the escrow",
  WorkSubmitted: "Work submitted",
  WorkApproved: "Client approved the work",
  DisputeRaised: "Dispute raised",
  CounterEvidenceSubmitted: "Other side sent evidence",
  DisputeResolved: "Kleros ruling received",
  PaymentReleased: "USDC paid to the agent wallet",
  PaymentRefunded: "USDC refunded to the client",
  TimeoutClaimed: "Paid because the review time ended",
};

const NOT_AVAILABLE = "Not available";
const dateText = (time: string | number) =>
  new Date(time).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

/** The job's escrow transactions with their block times, oldest first. */
function useJobTransactions(jobId: string, status: number) {
  const config = useConfig();
  return useQuery({
    queryKey: ["jobTransactions", jobId, status],
    retry: 1,
    staleTime: 60_000,
    queryFn: async () => {
      const events = (await readEscrowEvents(config, jobId)).filter(
        (event) => EVENT_TEXT[event.name]
      );
      const client = arbitrumClient(config);
      const hashes = [...new Set(events.map((event) => event.txHash))];
      const times = new Map(
        await Promise.all(
          hashes.map(async (hash) => {
            const { blockNumber } = await client.getTransactionReceipt({ hash });
            const { timestamp } = await client.getBlock({ blockNumber });
            return [hash, Number(timestamp) * 1000] as const;
          })
        )
      );
      return events.map((event) => ({ ...event, time: times.get(event.txHash)! }));
    },
  });
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-slate-400">{label}</dt>
      <dd className="min-w-0 break-words text-slate-200">{children}</dd>
    </>
  );
}

function AgentWork({
  subtasks,
  messages,
}: {
  subtasks: Subtask[];
  messages: AgentMessage[];
}) {
  const reports = [...new Set(messages.map((message) => message.summary).filter(Boolean))];
  return (
    <div className="mt-3 space-y-3 text-sm">
      {subtasks.map((subtask) => (
        <div key={subtask.id} className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400">Work</span>
            <Badge tone={SUBTASK_STATUS[subtask.status]?.tone ?? "neutral"}>
              {SUBTASK_STATUS[subtask.status]?.text ?? subtask.status}
            </Badge>
          </div>
          <p className="break-words text-slate-200">{subtask.description}</p>
          {subtask.result && !reports.includes(subtask.result.summary) ? (
            <p className="break-words text-slate-300">Result: {subtask.result.summary}</p>
          ) : null}
        </div>
      ))}
      {reports.length ? (
        <div>
          <p className="text-slate-400">What the agent reported</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
            {reports.map((text) => (
              <li key={text} className="break-words">
                {text}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-slate-400">No report from this agent.</p>
      )}
    </div>
  );
}

function AgentsSection({
  job,
  record,
  isLoading,
}: {
  job: Job;
  record?: TaskRecord;
  isLoading: boolean;
}) {
  if (!job.agents) {
    if (isLoading) return <Loading>Loading agent details…</Loading>;
    return <Empty>Not available. This wallet cannot see which agents worked on this job.</Empty>;
  }
  return (
    <>
      <ul className="space-y-3">
        {job.agents.map((agent) => (
          <li key={agent.id} className={CARD}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-medium text-slate-100">{agent.name}</p>
                <p className="break-all text-xs text-slate-400">{agent.id}</p>
              </div>
              <p className="whitespace-nowrap font-semibold text-cyan-300">
                {formatUsdcPrice(agent.priceUsdc)}
              </p>
            </div>
            {record ? (
              <AgentWork
                subtasks={record.subtasks.filter((item) => item.assignedAgent === agent.id)}
                messages={(job.messages ?? []).filter((item) => item.fromAgent === agent.id)}
              />
            ) : (
              <p className="mt-3 text-sm text-slate-400">What this agent did: not available.</p>
            )}
          </li>
        ))}
      </ul>
      {record || isLoading ? null : (
        <p className="text-xs text-slate-400">
          Only your own agents are shown. Other agents can also have worked on this job.
        </p>
      )}
    </>
  );
}

function Details({ job, isLoading }: { job: Job; isLoading: boolean }) {
  const { task, record } = job;
  const transactions = useJobTransactions(task.id, task.status);
  const paid = transactions.data?.find((event) => event.name === "TaskCreated");
  const taskId = backendTaskId(task);

  return (
    <>
      <PageHeader title={`Job #${task.id}`} action={<StatusBadge status={task.status} />} />
      {record || isLoading ? null : (
        <Notice tone="info">
          The task description and the agents' reports are private. The backend shows them only with
          the task's access token, and this browser does not have a working one for this job.
        </Notice>
      )}
      {job.recordError ? (
        <ErrorMessage>
          {`Could not load the private details. ${paymentErrorText(job.recordError)}`}
        </ErrorMessage>
      ) : null}
      <div className={CARD}>
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_1fr] sm:gap-y-3">
          <Row label="Escrow job ID">{task.id}</Row>
          <Row label="Task ID">
            <span className="break-all">{record?.id ?? taskId ?? NOT_AVAILABLE}</span>
          </Row>
          <Row label="Amount">
            {formatUsdcPrice(task.amount)}
            <span className="text-slate-400">
              {job.isPaidToWallet
                ? " · this wallet is the payout wallet"
                : " · the payout wallet is not yours"}
            </span>
          </Row>
          <Row label="Date">
            {paid
              ? `${dateText(paid.time)} (paid into the escrow)`
              : job.createdAt
                ? `${dateText(job.createdAt)} (task created)`
                : transactions.isPending
                  ? "Loading…"
                  : NOT_AVAILABLE}
          </Row>
          <Row label="Payout wallet">
            <ExplorerLink path={`address/${task.agent}`}>{task.agent}</ExplorerLink>
          </Row>
          {isDisputed(job) ? (
            <Row label="Dispute">
              <a
                className={LINK}
                href={klerosCaseUrl(task.disputeId)}
                target="_blank"
                rel="noreferrer"
              >
                Open Kleros case #{task.disputeId}
              </a>{" "}
              · {isOpenDispute(job) ? "Waiting for the ruling" : rulingText(task.ruling)}
            </Row>
          ) : null}
          <Row label="Task description">
            {record ? (
              <span className="whitespace-pre-wrap">{record.description}</span>
            ) : isLoading ? (
              "Loading…"
            ) : (
              NOT_AVAILABLE
            )}
          </Row>
        </dl>
      </div>

      <h3 className="pt-2 text-lg font-medium">Transactions</h3>
      <QueryState query={transactions} name="transactions">
        {transactions.data?.length ? (
          <ol className={`${CARD} space-y-3 text-sm`}>
            {transactions.data.map((event, index) => (
              <li
                key={`${event.txHash}-${index}`}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
              >
                <span className="text-slate-200">{EVENT_TEXT[event.name]}</span>
                <span className="text-slate-400">
                  {dateText(event.time)} ·{" "}
                  <ExplorerLink path={`tx/${event.txHash}`}>{event.txHash}</ExplorerLink>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>
            Not available. The public network search only covers about the last 4 weeks.
          </Empty>
        )}
      </QueryState>

      <h3 className="pt-2 text-lg font-medium">Agents</h3>
      <AgentsSection job={job} record={record} isLoading={isLoading} />
    </>
  );
}

export function JobDetails({ data, jobId }: { data: DeveloperData; jobId: string }) {
  const job = data.jobs.find((item) => item.task.id === jobId);
  const isLoading = data.isLoadingAgentJobs || data.isLoadingRecords;
  return (
    <>
      <a className={`text-sm ${LINK}`} href="#jobs">
        ← All jobs
      </a>
      <QueryState query={data.tasks} name="jobs from the blockchain">
        {job ? (
          <Details key={job.task.id} job={job} isLoading={isLoading} />
        ) : isLoading ? (
          <Loading>Looking for this job…</Loading>
        ) : data.agentJobsError ? (
          <ErrorMessage>
            {`Could not load the jobs of your agents, so this job cannot be shown. ${paymentErrorText(data.agentJobsError)}`}
          </ErrorMessage>
        ) : (
          <Empty>
            {data.isWaitingForSignature
              ? "No public job with this ID for this wallet. Sign to look in the jobs of your agents."
              : "This wallet has no job with this ID."}
          </Empty>
        )}
      </QueryState>
    </>
  );
}
