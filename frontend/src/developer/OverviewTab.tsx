import { formatUsdcPrice } from "../lib/format";
import { JobsTable } from "./JobsTable";
import { Empty, LINK, JobsNote, PageHeader, PaymentWarning, QueryState, Stat } from "./ui";
import {
  isInEscrow,
  isOpenDispute,
  isPaid,
  isRefunded,
  sumUsdc,
  type DeveloperData,
} from "./useDeveloperData";

export function WalletTotals({ jobs }: { jobs: DeveloperData["jobs"] }) {
  const walletJobs = jobs.filter((job) => job.isPaidToWallet);
  const total = (filter: typeof isPaid) =>
    formatUsdcPrice(sumUsdc(walletJobs.filter(filter).map((job) => job.task.amount)));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Stat label="Paid" value={total(isPaid)} hint="Sent to this wallet by the escrow" />
      <Stat
        label="In escrow"
        value={total(isInEscrow)}
        hint="Not yours yet. A dispute can return it to the client."
      />
    </div>
  );
}

export function OverviewTab({ data }: { data: DeveloperData }) {
  const { jobs } = data;
  const count = (filter: typeof isPaid) => String(jobs.filter(filter).length);
  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="Amounts are for the connected wallet. Job counts also include jobs that used your agents."
      />
      <PaymentWarning wallet={data.wallet} />
      <QueryState query={data.tasks} name="jobs from the blockchain">
        <WalletTotals jobs={jobs} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Open disputes" value={count(isOpenDispute)} />
          <Stat label="Jobs paid" value={count(isPaid)} />
          <Stat label="Jobs refunded" value={count(isRefunded)} />
        </div>
        <div className="flex items-center justify-between gap-3 pt-2">
          <h3 className="text-lg font-medium">Recent jobs</h3>
          {jobs.length ? (
            <a className={`text-sm ${LINK}`} href="#jobs">
              See all jobs
            </a>
          ) : null}
        </div>
        {jobs.length ? (
          <JobsTable jobs={jobs.slice(0, 5)} />
        ) : (
          <Empty>{data.isLoadingAgentJobs ? "Looking for jobs…" : "No jobs yet."}</Empty>
        )}
        <JobsNote data={data} />
      </QueryState>
    </>
  );
}
