import { formatUsdcPrice } from "../lib/format";
import { WalletTotals } from "./OverviewTab";
import { CARD, Empty, LINK, MatchNote, PageHeader, PaymentWarning, QueryState, Stat } from "./ui";
import {
  agentPrice,
  isInEscrow,
  isPaid,
  sumUsdc,
  type DeveloperData,
} from "./useDeveloperData";

const PRICE_NOTE =
  "These amounts are the agent's price in each job. They are not transfers to its wallet.";

function agentTotals(data: DeveloperData, agentId: string) {
  const jobs = data.allJobs.filter((job) => job.agents?.some((agent) => agent.id === agentId));
  const total = (filter: typeof isPaid) =>
    formatUsdcPrice(sumUsdc(jobs.filter(filter).map((job) => agentPrice(job, agentId))));
  return { jobs, paid: total(isPaid), inEscrow: total(isInEscrow) };
}

export function AgentTotals({ data, agentId }: { data: DeveloperData; agentId: string }) {
  const { jobs, paid, inEscrow } = agentTotals(data, agentId);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Price in paid jobs" value={paid} />
        <Stat label="Price in escrow jobs" value={inEscrow} />
        <Stat label="Jobs" value={String(jobs.length)} />
      </div>
      <p className="text-xs text-slate-400">{PRICE_NOTE}</p>
    </>
  );
}

export function EarningsTab({ data }: { data: DeveloperData }) {
  return (
    <>
      <PageHeader title="Earnings" />
      <PaymentWarning wallet={data.wallet} />
      <QueryState query={data.tasks} name="payments from the blockchain">
        <h3 className="text-lg font-medium">This wallet</h3>
        <WalletTotals jobs={data.jobs} />
        <h3 className="pt-2 text-lg font-medium">Per agent</h3>
        <QueryState query={data.agentList} name="agents">
          {data.myAgents.length ? (
            <>
              <ul className={`${CARD} divide-y divide-slate-800 !py-1`}>
                {data.myAgents.map((agent) => {
                  const totals = agentTotals(data, agent.id);
                  return (
                    <li
                      key={agent.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
                    >
                      <a className={`min-w-0 break-words font-medium ${LINK}`} href={`#agents/${agent.id}`}>
                        {agent.name}
                      </a>
                      <p className="tabular-nums text-slate-300">
                        {totals.paid} in paid jobs · {totals.inEscrow} in escrow jobs
                      </p>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-slate-400">{PRICE_NOTE}</p>
            </>
          ) : (
            <Empty>No agents registered with this wallet yet.</Empty>
          )}
        </QueryState>
        <MatchNote data={data} />
      </QueryState>
    </>
  );
}
