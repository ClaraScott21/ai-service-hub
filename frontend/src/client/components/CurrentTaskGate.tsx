import type { ReactNode } from "react";
import type { TaskRecord } from "@shared/types";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useTask } from "../hooks/useTask";
import { ErrorMessage } from "../../components/ErrorMessage";

/** Handles no task, loading and error, then shows the page for the current task. */
export function CurrentTaskGate({ children }: { children: (task: TaskRecord) => ReactNode }) {
  const { taskId } = useCurrentTask();
  const { data: task, error, isLoading } = useTask(taskId);

  if (!taskId) {
    return (
      <p className="rounded border border-dashed border-slate-700 p-6 text-slate-400">
        No task yet. Plan a task on the Marketplace page first.
      </p>
    );
  }
  return (
    <>
      {isLoading ? <p className="text-sm text-slate-400">Loading task…</p> : null}
      {error ? (
        <ErrorMessage>
          {`${task ? "Could not update the task." : "Could not load the task."} ${error.message}`}
        </ErrorMessage>
      ) : null}
      {task ? children(task) : null}
    </>
  );
}
