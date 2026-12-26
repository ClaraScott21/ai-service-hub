import { useState } from "react";
import { EscrowTaskStatus } from "@shared/types";
import { JobsTable } from "./JobsTable";
import { Empty, JobsNote, PageHeader, QueryState, STATUS_TEXT } from "./ui";
import type { DeveloperData } from "./useDeveloperData";

const STATUSES = [
  EscrowTaskStatus.Funded,
  EscrowTaskStatus.Submitted,
  EscrowTaskStatus.Disputed,
  EscrowTaskStatus.Released,
  EscrowTaskStatus.Refunded,
];
const SELECT =
  "mt-1 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100";

export function JobsTab({ data }: { data: DeveloperData }) {
  const [status, setStatus] = useState("");
  const [agentId, setAgentId] = useState("");

  const agents = new Map(data.myAgents.map((agent) => [agent.id, agent.name]));
  for (const job of data.jobs) job.agents?.forEach(({ id, name }) => agents.set(id, name));

  const shown = data.jobs.filter(
    (job) =>
      (!status || job.task.status === Number(status)) &&
      (!agentId || job.agents?.some((agent) => agent.id === agentId))
  );

  return (
    <>
      <PageHeader title="Jobs" subtitle="Jobs that pay this wallet or used one of your agents." />
      <QueryState query={data.tasks} name="jobs from the blockchain">
        <div className="grid gap-3 sm:max-w-xl sm:grid-cols-2">
          <label className="text-sm text-slate-400">
            Status
            <select
              className={SELECT}
              name="status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">All statuses</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {STATUS_TEXT[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-slate-400">
            Agent
            <select
              className={SELECT}
              name="agent"
              value={agentId}
              onChange={(event) => setAgentId(event.target.value)}
            >
              <option value="">All agents</option>
              {[...agents].map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {shown.length ? (
          <JobsTable jobs={shown} />
        ) : (
          <Empty>
            {data.jobs.length
              ? "No jobs match these filters."
              : data.isLoadingAgentJobs
                ? "Looking for jobs…"
                : "No jobs yet."}
          </Empty>
        )}
        <JobsNote data={data} />
      </QueryState>
    </>
  );
}
