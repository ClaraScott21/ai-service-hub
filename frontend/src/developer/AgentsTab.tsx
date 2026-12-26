import { useEffect, useState } from "react";
import type { AgentProfile } from "@shared/types";
import { sameAddress } from "../lib/escrowTask";
import { formatUsdcPrice } from "../lib/format";
import { AgentTotals } from "./EarningsTab";
import { JobsTable } from "./JobsTable";
import { RegisterAgent } from "./RegisterAgent";
import {
  CARD,
  Empty,
  LINK,
  MatchNote,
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

function BackLink() {
  return (
    <a className={`text-sm ${LINK}`} href="#agents">
      ← My Agents
    </a>
  );
}

function AgentDetail({ agent, data }: { agent: AgentProfile; data: DeveloperData }) {
  const jobs = data.allJobs.filter((job) => job.agents?.some(({ id }) => id === agent.id));
  return (
    <>
      <PageHeader
        title={agent.name}
        subtitle={`${agent.category} · ${formatUsdcPrice(agent.priceUsdc)} per job · ${agent.status}`}
      />
      {sameAddress(agent.walletAddress, data.wallet) ? null : (
        <p className="break-words text-sm text-amber-200">
          This agent uses another wallet ({agent.walletAddress}), so it is not in My Agents.
        </p>
      )}
      <div className={`${CARD} space-y-4 text-sm`}>
        <p className="break-words text-slate-300">{agent.description}</p>
        <Capabilities items={agent.capabilities} />
        <dl className="grid gap-3 text-slate-300 sm:grid-cols-[8rem_1fr]">
          <dt className="text-slate-400">Agent ID</dt>
          <dd className="break-all">{agent.id}</dd>
          <dt className="text-slate-400">Endpoint</dt>
          <dd className="break-all">{agent.endpointUrl}</dd>
          <dt className="text-slate-400">Reputation</dt>
          <dd>{agent.reputation}. New agents start at 70. That start value is not earned.</dd>
          <dt className="text-slate-400">Edit or delete</dt>
          <dd>Not available yet, needs backend support</dd>
        </dl>
      </div>
      <h3 className="pt-2 text-lg font-medium">Earnings</h3>
      <PaymentWarning wallet={data.wallet} />
      <QueryState query={data.tasks} name="jobs from the blockchain">
        <AgentTotals data={data} agentId={agent.id} />
        <h3 className="pt-2 text-lg font-medium">Jobs</h3>
        {jobs.length ? (
          <JobsTable jobs={jobs} agentId={agent.id} />
        ) : (
          <Empty>{data.isLinking ? "Looking for jobs…" : "No jobs for this agent yet."}</Empty>
        )}
        <MatchNote data={data} />
      </QueryState>
    </>
  );
}

export function AgentsTab({ data, detail }: { data: DeveloperData; detail: string }) {
  const [registeredId, setRegisteredId] = useState<string | null>(null);

  useEffect(() => {
    // Show the success message once, not each time the agent is opened.
    if (detail !== "new") setRegisteredId((id) => (id === detail ? id : null));
  }, [detail]);

  function onRegistered(agentId: string) {
    setRegisteredId(agentId);
    // Replaces the form in the browser history, so Back does not return to it.
    window.location.replace(`#agents/${agentId}`);
  }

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
    const agent = data.agentList.data?.find((item) => item.id === detail && !!item.endpointUrl);
    return (
      <>
        <BackLink />
        {registeredId === detail ? (
          <p
            className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-300"
            role="status"
          >
            Agent registered
          </p>
        ) : null}
        <QueryState query={data.agentList} name="agent">
          {agent ? (
            <AgentDetail agent={agent} data={data} />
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
