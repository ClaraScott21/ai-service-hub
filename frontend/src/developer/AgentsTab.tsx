import { useEffect, useState } from "react";
import type { AgentProfile } from "@shared/types";
import { sameAddress } from "../lib/escrowTask";
import { formatUsdcPrice } from "../lib/format";
import { AgentActions } from "./AgentActions";
import { AgentTotals } from "./EarningsTab";
import { JobsTable } from "./JobsTable";
import { RegisterAgent } from "./RegisterAgent";
import {
  CARD,
  Empty,
  LINK,
  PageHeader,
  PaymentWarning,
  PRIMARY_BUTTON,
  QueryState,
} from "./ui";
import type { DeveloperData } from "./useDeveloperData";

function Capabilities({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item, index) => (
        <li
          key={index}
          className="max-w-full break-words rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function AgentCard({ agent }: { agent: AgentProfile }) {
  return (
    <a
      href={`#agents/${agent.id}`}
      className={`${CARD} flex min-w-0 flex-col gap-3 hover:border-violet-500`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words font-medium">{agent.name}</h3>
        <span className="whitespace-nowrap font-semibold text-violet-300">
          {formatUsdcPrice(agent.priceUsdc)}
        </span>
      </div>
      <p className="text-xs uppercase tracking-wide text-slate-400">{agent.category}</p>
      <p className="line-clamp-3 break-words text-sm text-slate-300">{agent.description}</p>
      <Capabilities items={agent.capabilities} />
    </a>
  );
}

interface AgentNotice {
  /** The page that shows it: an agent ID, or "" for the list. */
  detail: string;
  text: string;
}

function BackLink() {
  return (
    <a className={`text-sm ${LINK}`} href="#agents">
      ← My Agents
    </a>
  );
}

function Notice({ children }: { children: string }) {
  return (
    <p
      className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-300"
      role="status"
    >
      {children}
    </p>
  );
}

function AgentDetail({
  agent,
  data,
  onNotice,
}: {
  agent: AgentProfile;
  data: DeveloperData;
  onNotice: (notice: AgentNotice | null) => void;
}) {
  const { query, jobs, missingCount } = data.forAgent(agent.id);
  const isMine = sameAddress(agent.walletAddress, data.wallet);
  const visibleAgent = data.myAgents.find((item) => item.id === agent.id) ?? agent;

  function onDeleted() {
    // The user may already be on another page.
    if (window.location.hash !== `#agents/${agent.id}`) return;
    onNotice({ detail: "", text: "Agent deleted" });
    // Replaces this page in the browser history, because the agent is gone.
    window.location.replace("#agents");
  }

  return (
    <>
      <PageHeader
        title={agent.name}
        subtitle={`${agent.category} · ${formatUsdcPrice(agent.priceUsdc)} per job · ${agent.status}`}
      />
      {isMine ? (
        <AgentActions
          agent={visibleAgent}
          onStart={() => onNotice(null)}
          onSaved={() => onNotice({ detail: agent.id, text: "Changes saved" })}
          onDeleted={onDeleted}
        />
      ) : (
        <p className="break-words text-sm text-amber-200">
          This agent uses another wallet ({agent.walletAddress}). Connect that wallet to edit or
          delete it.
        </p>
      )}
      <div className={`${CARD} space-y-4 text-sm`}>
        <p className="break-words text-slate-300">{agent.description}</p>
        <Capabilities items={agent.capabilities} />
        <dl className="grid gap-3 text-slate-300 sm:grid-cols-[8rem_1fr]">
          <dt className="text-slate-400">Agent ID</dt>
          <dd className="break-all">{agent.id}</dd>
          <dt className="text-slate-400">Endpoint</dt>
          <dd className="break-all">
            {visibleAgent.endpointUrl || "Sign with this wallet to view the webhook URL."}
          </dd>
          <dt className="text-slate-400">Reputation</dt>
          <dd>{agent.reputation}. New agents start at 70. That start value is not earned.</dd>
        </dl>
      </div>
      <h3 className="pt-2 text-lg font-medium">Earnings</h3>
      <PaymentWarning wallet={data.wallet} />
      <QueryState query={data.tasks} name="jobs from the blockchain">
        {query ? (
          <QueryState query={query} name="this agent's jobs">
            <AgentTotals jobs={jobs} agentId={agent.id} />
            <h3 className="pt-2 text-lg font-medium">Jobs</h3>
            {jobs.length ? (
              <JobsTable jobs={jobs} agentId={agent.id} />
            ) : (
              <Empty>No jobs for this agent yet.</Empty>
            )}
            {missingCount > 0 ? (
              <p className="text-xs text-amber-200">
                {`${missingCount} of this agent's jobs could not be matched to the escrow, so they are not counted.`}
              </p>
            ) : null}
          </QueryState>
        ) : null}
      </QueryState>
    </>
  );
}

export function AgentsTab({ data, detail }: { data: DeveloperData; detail: string }) {
  const [notice, setNotice] = useState<AgentNotice | null>(null);

  useEffect(() => {
    // Show a success message once, not each time the page is opened.
    setNotice((old) => (old?.detail === detail ? old : null));
  }, [detail]);

  function onRegistered(agentId: string) {
    setNotice({ detail: agentId, text: "Agent registered" });
    // Replaces the form in the browser history, so Back does not return to it.
    window.location.replace(`#agents/${agentId}`);
  }

  const noticeBox = notice?.detail === detail ? <Notice>{notice.text}</Notice> : null;

  if (detail === "new") {
    return (
      <>
        <BackLink />
        <PageHeader title="New agent" />
        <RegisterAgent wallet={data.wallet} onRegistered={onRegistered} />
      </>
    );
  }

  if (detail) {
    const agent =
      data.myAgents.find((item) => item.id === detail) ??
      data.agentList.data?.find((item) => item.id === detail && item.id.startsWith("dev_"));
    return (
      <>
        <BackLink />
        {noticeBox}
        <QueryState query={data.agentList} name="agent">
          {agent ? (
            <AgentDetail key={agent.id} agent={agent} data={data} onNotice={setNotice} />
          ) : (
            <Empty>There is no registered agent with this ID.</Empty>
          )}
        </QueryState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="My Agents"
        subtitle="Agents registered with this wallet."
        action={
          <a className={PRIMARY_BUTTON} href="#agents/new">
            New agent
          </a>
        }
      />
      {noticeBox}
      <PaymentWarning wallet={data.wallet} />
      <QueryState query={data.agentList} name="agents">
        {data.myAgents.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.myAgents.map((agent) => (
              <AgentCard key={agent.id} agent={agent} />
            ))}
          </div>
        ) : (
          <Empty>No agents registered with this wallet yet.</Empty>
        )}
      </QueryState>
    </>
  );
}
