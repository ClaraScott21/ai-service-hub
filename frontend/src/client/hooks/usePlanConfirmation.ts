import type { TaskRecord } from "@shared/types";
import { useCurrentTask } from "../context/CurrentTaskContext";

/** Remembers the exact list that the client confirmed, so a new plan always starts unconfirmed. */
export function usePlanConfirmation(task: TaskRecord | undefined) {
  const { confirmedPlan, setConfirmedPlan } = useCurrentTask();
  const plan = task ? `${task.id}:${task.acceptanceCriteria}` : null;
  return {
    isConfirmed: plan !== null && confirmedPlan === plan,
    setIsConfirmed: (isConfirmed: boolean) => setConfirmedPlan(isConfirmed ? plan : null),
  };
}
