import { SubtaskStatus, TaskStatus } from "@shared/types";
import { ErrorMessage } from "../../components/ErrorMessage";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useAgents } from "../hooks/useAgents";
import { useTask } from "../hooks/useTask";

const SUBTASK_COLOR: Record<SubtaskStatus, string> = {
  [SubtaskStatus.Pending]: "bg-slate-800 text-slate-300",
  [SubtaskStatus.Assigned]: "bg-slate-800 text-slate-300",
  [SubtaskStatus.Running]: "bg-cyan-900 text-cyan-200",
  [SubtaskStatus.Completed]: "bg-emerald-900 text-emerald-200",
  [SubtaskStatus.Failed]: "bg-red-900 text-red-200",
  [SubtaskStatus.Disputed]: "bg-amber-900 text-amber-200",
};

export function LiveAgentRun() {
  const { taskId } = useCurrentTask();
  const { data: task, error, isLoading } = useTask(taskId);
  const agents = useAgents();

  // Falls back to the real agent ID if the agent list did not load.
  const agentName = (id: string) => agents.data?.find((agent) => agent.id === id)?.name ?? id;

  const isNotPaid =
    task?.status === TaskStatus.Draft ||
    task?.status === TaskStatus.Planned ||
    task?.status === TaskStatus.AwaitingFunding;

  // The backend keeps the task "running" until the escrow shows the submitted work.
  const isWaitingForChain =
    task?.status === TaskStatus.Running &&
    task.deliverables.length > 0 &&
    task.deliverables.every((item) => item.verified);

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Live Agent Run</h2>
        <p className="mt-1 text-sm text-slate-400">Agents work on your task after payment is confirmed.</p>
      </div>

      {!taskId ? (
        <p className="rounded border border-dashed border-slate-700 p-6 text-slate-400">
          No task yet. Plan a task on the Marketplace page first.
        </p>
      ) : null}
      {isLoading ? (
        <p className="text-sm text-slate-400" role="status">
          Loading task…
        </p>
      ) : null}
      {error ? (
        <ErrorMessage>
          {task
            ? `Could not update the task. This is the last known status. ${error.message}`
            : `Could not load the task. ${error.message}`}
        </ErrorMessage>
      ) : null}

      {task ? (
        <>
          <div className="space-y-2 rounded border border-slate-800 bg-slate-950 p-4">
            <p>
              Task status:{" "}
              <span className="font-semibold text-cyan-400" role="status">
                {task.status.replace(/_/g, " ")}
              </span>
            </p>
            <p className="whitespace-pre-wrap break-words text-sm text-slate-300">
              {task.description}
            </p>
            <p className="break-all text-xs text-slate-400">
              {task.id} · Last update: {new Date(task.updatedAt).toLocaleString()}
            </p>
          </div>

          {isNotPaid ? (
            <p className="text-sm text-amber-300">
              Work has not started. Agents start after the payment is confirmed.
            </p>
          ) : null}
          {isWaitingForChain ? (
            <p className="text-sm text-amber-300">
              The work passed the backend's tests. It is waiting for the agent wallet to submit it
              on-chain.
            </p>
          ) : null}
          {task.status === TaskStatus.Failed ? (
            <ErrorMessage>
              This task failed. Subtasks below show their last saved status, so one may still say
              running.
            </ErrorMessage>
          ) : null}

          <div>
            <h3 className="text-lg font-semibold">Subtasks</h3>
            {task.subtasks.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">The backend returned no subtasks.</p>
            ) : null}
            <ul className="mt-2 space-y-3">
              {task.subtasks.map((subtask) => (
                <li
                  key={subtask.id}
                  className="space-y-2 rounded border border-slate-800 bg-slate-950 p-4 text-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-medium">{agentName(subtask.assignedAgent)}</h4>
                    <span className={`rounded px-2 py-1 text-xs ${SUBTASK_COLOR[subtask.status]}`}>
                      {subtask.status}
                    </span>
                  </div>
                  <p className="break-words text-slate-300">{subtask.description}</p>
                  <p className="text-slate-400">
                    Hired by:{" "}
                    {subtask.hiredByAgentId
                      ? agentName(subtask.hiredByAgentId)
                      : "no other agent (assigned in the plan)"}
                  </p>
                  {subtask.result ? (
                    <p className="break-words text-slate-400">Result: {subtask.result.summary}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </section>
  );
}
