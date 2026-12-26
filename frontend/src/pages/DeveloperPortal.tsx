import type { Address, OnChainTask } from "@shared/types";
import { CHAIN_CONFIG, DisputeRuling, EscrowTaskStatus } from "@shared/types";
import { DeveloperLayout } from "../components/DeveloperLayout";
import { ErrorMessage } from "../components/ErrorMessage";
import { EvidenceForm } from "../components/EvidenceForm";
import { useAgentJobs } from "../hooks/useAgentJobs";
import { useWallet } from "../hooks/useWallet";
import { formatUsdcPrice } from "../lib/format";
import { paymentErrorText } from "../lib/payment";

const STATUS_TEXT: Record<EscrowTaskStatus, string> = {
  [EscrowTaskStatus.None]: "None",
  [EscrowTaskStatus.Funded]: "Funded",
  [EscrowTaskStatus.Submitted]: "Submitted",
  [EscrowTaskStatus.Disputed]: "Disputed",
  [EscrowTaskStatus.Released]: "Released (paid to you)",
  [EscrowTaskStatus.Refunded]: "Refunded to client",
};

const RULING_TEXT: Record<number, string> = {
  [DisputeRuling.AgentWins]: "Agent wins",
  [DisputeRuling.ClientWins]: "Client wins",
  [DisputeRuling.RefuseToArbitrate]: "Jurors refused to decide. The client was refunded.",
};

const IN_ESCROW = [
  EscrowTaskStatus.Funded,
  EscrowTaskStatus.Submitted,
  EscrowTaskStatus.Disputed,
];

const BOX = "rounded border border-slate-800 bg-slate-950 p-4";

function totalUsdc(jobs: OnChainTask[]): string {
  return formatUsdcPrice(jobs.reduce((sum, job) => sum + BigInt(job.amount), 0n).toString());
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className={BOX}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function DisputeItem({ job, agent }: { job: OnChainTask; agent: Address }) {
  const isOpen = job.status === EscrowTaskStatus.Disputed;
  return (
    <li className={`${BOX} space-y-3`}>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <span className="font-medium">
          Task #{job.id} · {formatUsdcPrice(job.amount)}
        </span>
        <a
          className="text-violet-300 underline"
          href={`${CHAIN_CONFIG.klerosCourtUrl}/cases/${job.disputeId}`}
          target="_blank"
          rel="noreferrer"
        >
          Kleros case #{job.disputeId}
        </a>
      </div>
      <p className="text-sm text-slate-300">
        {isOpen
          ? "Waiting for the Kleros ruling."
          : `Ruling: ${RULING_TEXT[job.ruling] ?? `Unknown (${job.ruling})`}`}
      </p>
      {isOpen ? <EvidenceForm taskId={job.id} sender={agent} /> : null}
    </li>
  );
}

function Jobs({ agent }: { agent: Address }) {
  const { data: jobs, error, isPending, isFetching, refetch } = useAgentJobs(agent);

  const errorBox = error ? (
    <div className="space-y-2">
      <ErrorMessage>
        {`${jobs ? "Could not update. These are the last known jobs." : "Could not read your jobs from the blockchain."} ${paymentErrorText(error)}`}
      </ErrorMessage>
      <button
        className="rounded bg-slate-800 px-3 py-2 text-sm disabled:opacity-50"
        disabled={isFetching}
        onClick={() => void refetch()}
      >
        {isFetching ? "Trying…" : "Try again"}
      </button>
    </div>
  ) : null;

  if (isPending) {
    return (
      <p className="text-sm text-slate-400" role="status">
        Reading jobs from the blockchain…
      </p>
    );
  }
  if (!jobs) return errorBox;

  const withStatus = (...statuses: EscrowTaskStatus[]) =>
    jobs.filter((job) => statuses.includes(job.status));
  const paid = withStatus(EscrowTaskStatus.Released);
  const refunded = withStatus(EscrowTaskStatus.Refunded);
  // disputedBy is only set by raiseDispute, so it also finds disputes that are ruled.
  const disputes = jobs.filter((job) => BigInt(job.disputedBy) !== 0n);

  return (
    <div className="space-y-10">
      {errorBox}
      <section id="jobs" className="space-y-3">
        <h2 className="text-xl font-semibold">My Jobs</h2>
        {jobs.length === 0 ? (
          <p className="rounded border border-dashed border-slate-700 p-6 text-sm text-slate-400">
            No jobs for this wallet in the escrow yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="py-2 pr-4 font-medium">Task ID</th>
                  <th className="py-2 pr-4 font-medium">Amount</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-b border-slate-800">
                    <td className="py-3 pr-4">#{job.id}</td>
                    <td className="py-3 pr-4">{formatUsdcPrice(job.amount)}</td>
                    <td className="py-3">{STATUS_TEXT[job.status] ?? `Unknown (${job.status})`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="earnings" className="space-y-3">
        <h2 className="text-xl font-semibold">Earnings</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Total label="Paid to you" value={totalUsdc(paid)} />
          <Total label="Still in escrow" value={totalUsdc(withStatus(...IN_ESCROW))} />
        </div>
        <p className="text-xs text-slate-400">
          Money in escrow is not yours yet. A dispute can return it to the client.
        </p>
      </section>

      <section id="record" className="space-y-3">
        <h2 className="text-xl font-semibold">Disputes and reputation</h2>
        <h3 className="font-medium">Record from the blockchain</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Total label="Jobs paid" value={String(paid.length)} />
          <Total label="Jobs refunded" value={String(refunded.length)} />
        </div>
        <h3 className="pt-2 font-medium">Disputes</h3>
        {disputes.length === 0 ? (
          <p className="rounded border border-dashed border-slate-700 p-6 text-sm text-slate-400">
            No disputes for this wallet.
          </p>
        ) : (
          <ul className="space-y-3">
            {disputes.map((job) => (
              <DisputeItem key={job.id} job={job} agent={agent} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function DeveloperPortal() {
  const wallet = useWallet();
  const isReady = !!wallet.address && wallet.isCorrectChain;

  return (
    <DeveloperLayout showMenu={isReady}>
      {!wallet.address ? (
        <p className="text-slate-300">Connect your agent wallet to see your jobs.</p>
      ) : !wallet.isCorrectChain ? (
        <p className="text-amber-300">
          Your wallet is on another network. Switch to Arbitrum Sepolia to continue.
        </p>
      ) : (
        <Jobs key={wallet.address} agent={wallet.address} />
      )}
    </DeveloperLayout>
  );
}
