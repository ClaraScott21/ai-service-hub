import { TaskStatus } from "@shared/types";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Badge, CARD, Empty, H3, Loading, Notice, PageHeader } from "../../components/ui";
import { TaskStatusBadge } from "../components/TaskStatusBadge";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useAgents } from "../hooks/useAgents";
import { useTask } from "../hooks/useTask";
import { SUBTASK_STATUS } from "../lib/taskStatus";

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
    <section className="space-y-6">
      <PageHeader
        title="Agents at work"
        subtitle="Agents start after your payment is confirmed. This page updates by itself."
      />

      {!taskId ? <Empty>No task yet. Start with step 1, Create task.</Empty> : null}
      {isLoading ? <Loading>Loading task…</Loading> : null}
      {error ? (
        <ErrorMessage>
          {task
            ? `Could not update the task. This is the last known status. ${error.message}`
            : `Could not load the task. ${error.message}`}
        </ErrorMessage>
      ) : null}

      {task ? (
        <>
          <div className={`${CARD} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className={H3}>Your task</h3>
              <span role="status">
                <TaskStatusBadge status={task.status} />
              </span>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
              {task.description}
            </p>
            <p className="text-xs text-slate-400">
              Last update: {new Date(task.updatedAt).toLocaleString()}
            </p>
          </div>

          {isNotPaid ? (
            <Notice tone="warning">
              Work has not started. Agents start after the payment is confirmed.
            </Notice>
          ) : null}
          {isWaitingForChain ? (
            <Notice tone="info">
              The work passed the backend's tests. It is waiting for the agent wallet to submit it
              on-chain.
            </Notice>
          ) : null}
          {task.status === TaskStatus.Failed ? (
            <ErrorMessage>
              This task failed. Subtasks below show their last saved status, so one may still say
              working.
            </ErrorMessage>
          ) : null}

          <div>
            <h3 className={H3}>Who is doing what</h3>
            {task.subtasks.length === 0 ? (
              <div className="mt-3">
                <Empty>The backend returned no subtasks.</Empty>
              </div>
            ) : null}
            <ul className="mt-3 grid gap-4 md:grid-cols-2">
              {task.subtasks.map((subtask) => (
                <li key={subtask.id} className={`${CARD} min-w-0 space-y-2 text-sm`}>
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="min-w-0 break-words font-medium text-slate-50">
                      {agentName(subtask.assignedAgent)}
                    </h4>
                    <Badge tone={SUBTASK_STATUS[subtask.status]?.tone ?? "neutral"}>
                      {SUBTASK_STATUS[subtask.status]?.text ?? subtask.status}
                    </Badge>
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
