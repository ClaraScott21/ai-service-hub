import { useState } from "react";
import type { Address } from "@shared/types";
import { EvidenceForm } from "../components/EvidenceForm";
import { Badge } from "../components/ui";
import { klerosCaseUrl, rulingText, sameAddress } from "../lib/escrowTask";
import { formatUsdcPrice } from "../lib/format";
import { CARD, Empty, LINK, JobsNote, PageHeader, QueryState, SECONDARY_BUTTON } from "./ui";
import { isDisputed, isOpenDispute, type DeveloperData, type Job } from "./useDeveloperData";

function DisputeCard({ job, wallet }: { job: Job; wallet: Address }) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const { task } = job;
  const isOpen = isOpenDispute(job);

  return (
    <li className={`${CARD} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">
          Job #{task.id} · {formatUsdcPrice(task.amount)}
        </p>
        <Badge tone={isOpen ? "warning" : "neutral"}>{isOpen ? "Open" : "Ruled"}</Badge>
      </div>
      <p className="text-sm text-slate-300">
        {isOpen ? "Waiting for the Kleros ruling." : rulingText(task.ruling)} Raised by the{" "}
        {sameAddress(task.disputedBy, task.client) ? "client" : "agent"}.
      </p>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <a
          className={LINK}
          href={klerosCaseUrl(task.disputeId)}
          target="_blank"
          rel="noreferrer"
        >
          Kleros case #{task.disputeId}
        </a>
        {isOpen && job.isPaidToWallet ? (
          <button
            type="button"
            className={SECONDARY_BUTTON}
            aria-expanded={isFormOpen}
            onClick={() => setIsFormOpen((open) => !open)}
          >
            {isFormOpen ? "Close" : "Add evidence"}
          </button>
        ) : null}
      </div>
      {isOpen && !job.isPaidToWallet ? (
        <p className="text-xs text-slate-400">
          Only the client or the agent wallet in the escrow can add evidence here.
        </p>
      ) : null}
      {isOpen && isFormOpen ? (
        <div className="border-t border-slate-800 pt-4">
          <EvidenceForm taskId={task.id} sender={wallet} />
        </div>
      ) : null}
    </li>
  );
}

export function DisputesTab({ data }: { data: DeveloperData }) {
  const disputes = data.jobs.filter(isDisputed);
  return (
    <>
      <PageHeader title="Disputes" subtitle="Kleros jurors decide who gets the USDC." />
      <QueryState query={data.tasks} name="disputes from the blockchain">
        {disputes.length ? (
          <ul className="space-y-4">
            {disputes.map((job) => (
              <DisputeCard key={job.task.id} job={job} wallet={data.wallet} />
            ))}
          </ul>
        ) : (
          <Empty>{data.isLoadingAgentJobs ? "Looking for disputes…" : "No disputes."}</Empty>
        )}
        <JobsNote data={data} />
      </QueryState>
    </>
  );
}
