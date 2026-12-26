import type { ReactNode } from "react";
import type { TaskRecord } from "@shared/types";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { useTask } from "../hooks/useTask";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Empty, Loading } from "../../components/ui";

/** Handles no task, loading and error, then shows the page for the current task. */
export function CurrentTaskGate({ children }: { children: (task: TaskRecord) => ReactNode }) {
  const { taskId } = useCurrentTask();
  const { data: task, error, isLoading } = useTask(taskId);

  if (!taskId) {
    return <Empty>No task yet. Start with step 1, Create task.</Empty>;
  }
  return (
    <>
      {isLoading ? <Loading>Loading task…</Loading> : null}
      {error ? (
        <ErrorMessage>
          {`${task ? "Could not update the task." : "Could not load the task."} ${error.message}`}
        </ErrorMessage>
      ) : null}
      {task ? children(task) : null}
    </>
  );
}
