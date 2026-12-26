import { CHAIN_CONFIG } from "@shared/types";
import { klerosCaseUrl } from "../lib/escrowTask";
import { formatUsdcPrice } from "../lib/format";
import { LINK, StatusBadge } from "./ui";
import { agentPrice, isDisputed, type Job } from "./useDeveloperData";

function agentNames(job: Job): string {
  return job.agents?.map((agent) => agent.name).join(", ") || "Not known";
}

/** With agentId, the amount is that agent's price instead of the full payment. */
export function JobsTable({ jobs, agentId }: { jobs: Job[]; agentId?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            <th className="px-2 py-3 sm:px-4 font-medium">Job</th>
            {agentId ? null : (
              <th className="hidden px-2 py-3 sm:px-4 font-medium lg:table-cell">Agents</th>
            )}
            <th className="px-2 py-3 sm:px-4 font-medium">{agentId ? "Agent price" : "Amount"}</th>
            <th className="px-2 py-3 sm:px-4 font-medium">Status</th>
            <th className="px-2 py-3 sm:px-4 font-medium">Links</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {jobs.map((job) => (
            <tr
              key={job.task.id}
              className="cursor-pointer align-top transition hover:bg-slate-800/50"
              onClick={(event) => {
                // The links in the row still work, and selecting text does not open the job.
                if ((event.target as Element).closest("a")) return;
                if (window.getSelection()?.toString()) return;
                window.location.hash = `jobs/${job.task.id}`;
              }}
            >
              <td className="px-2 py-3 sm:px-4">
                <a className={`font-medium ${LINK}`} href={`#jobs/${job.task.id}`}>
                  #{job.task.id}
                  <span className="sr-only"> job details</span>
                </a>
                {job.record ? (
                  <p className="mt-1 line-clamp-2 max-w-xs break-words text-xs text-slate-400">
                    {job.record.description}
                  </p>
                ) : null}
              </td>
              {agentId ? null : (
                <td className="hidden max-w-xs px-2 py-3 sm:px-4 text-slate-300 lg:table-cell">
                  {agentNames(job)}
                </td>
              )}
              <td className="whitespace-nowrap px-2 py-3 sm:px-4 tabular-nums">
                {formatUsdcPrice(agentId ? agentPrice(job, agentId) : job.task.amount)}
              </td>
              <td className="px-2 py-3 sm:px-4">
                <StatusBadge status={job.task.status} />
              </td>
              <td className="px-2 py-3 sm:px-4">
                <div className="flex flex-col gap-1">
                  {job.txHash ? (
                    <a
                      className={LINK}
                      href={`${CHAIN_CONFIG.explorerUrl}/tx/${job.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Arbiscan
                    </a>
                  ) : null}
                  {isDisputed(job) ? (
                    <a
                      className={LINK}
                      href={klerosCaseUrl(job.task.disputeId)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Kleros
                    </a>
                  ) : null}
                  {!job.txHash && !isDisputed(job) ? "—" : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
