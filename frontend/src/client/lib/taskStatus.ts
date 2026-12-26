import type { TaskRecord } from "@shared/types";
import { SubtaskStatus, TaskStatus } from "@shared/types";
import type { Tone } from "../../components/ui";
import { isUndeliveredRefund, isWaitingForRefund } from "./deadline";

/** Plain words for the status that the backend returned. */
export const TASK_STATUS: Record<TaskStatus, { text: string; tone: Tone }> = {
  [TaskStatus.Draft]: { text: "Draft", tone: "neutral" },
  [TaskStatus.Planned]: { text: "Waiting for payment", tone: "warning" },
  [TaskStatus.AwaitingFunding]: { text: "Waiting for payment", tone: "warning" },
  [TaskStatus.Funded]: { text: "Paid into escrow", tone: "info" },
  [TaskStatus.Running]: { text: "Agents working", tone: "info" },
  [TaskStatus.Submitted]: { text: "Ready to review", tone: "review" },
  [TaskStatus.Approved]: { text: "Approved", tone: "success" },
  [TaskStatus.Disputed]: { text: "In dispute", tone: "warning" },
  [TaskStatus.Released]: { text: "Agent paid", tone: "success" },
  [TaskStatus.Refunded]: { text: "Client refunded", tone: "neutral" },
  [TaskStatus.Failed]: { text: "Failed", tone: "danger" },
};

export const SUBTASK_STATUS: Record<SubtaskStatus, { text: string; tone: Tone }> = {
  [SubtaskStatus.Pending]: { text: "Waiting", tone: "neutral" },
  [SubtaskStatus.Assigned]: { text: "Assigned", tone: "neutral" },
  [SubtaskStatus.Running]: { text: "Working", tone: "info" },
  [SubtaskStatus.Completed]: { text: "Done", tone: "success" },
  [SubtaskStatus.Failed]: { text: "Failed", tone: "danger" },
  [SubtaskStatus.Disputed]: { text: "In dispute", tone: "warning" },
};

export const STEP_IDS = ["create", "pay", "work", "review", "dispute"] as const;
export type StepId = (typeof STEP_IDS)[number];
export type StepState = "todo" | "now" | "done" | "problem";

/** The step that a task is at now. It only reads the status that the backend returned. */
export function stageOf(task: TaskRecord): StepId {
  switch (task.status) {
    case TaskStatus.Draft:
    case TaskStatus.Planned:
    case TaskStatus.AwaitingFunding:
      return "pay";
    case TaskStatus.Funded:
    case TaskStatus.Running:
    case TaskStatus.Failed:
      return "work";
    case TaskStatus.Disputed:
      return "dispute";
    default:
      if (isUndeliveredRefund(task)) return "work";
      return task.dispute ? "dispute" : "review";
  }
}

/** Which steps are done. It only reads the task and if the client confirmed its plan. */
export function stepStates(
  task: TaskRecord | undefined,
  isPlanConfirmed: boolean
): Record<StepId, StepState> {
  const steps: Record<StepId, StepState> = {
    create: "now",
    pay: "todo",
    work: "todo",
    review: "todo",
    dispute: "todo",
  };
  if (!task || (!task.fundTxHash && !isPlanConfirmed)) return steps;
  steps.create = "done";
  steps.pay = task.fundTxHash ? "done" : "now";
  switch (task.status) {
    case TaskStatus.Funded:
    case TaskStatus.Running:
      return { ...steps, work: "now" };
    case TaskStatus.Failed:
      return { ...steps, work: "problem" };
    case TaskStatus.Submitted:
    case TaskStatus.Approved:
      return { ...steps, work: "done", review: "now" };
    case TaskStatus.Disputed:
      return { ...steps, work: "done", review: "done", dispute: "now" };
    case TaskStatus.Released:
    case TaskStatus.Refunded:
      if (isUndeliveredRefund(task)) return { ...steps, work: "problem" };
      return {
        ...steps,
        work: "done",
        review: "done",
        dispute: task.dispute ? "done" : "todo",
      };
    default:
      return steps;
  }
}

/** One sentence that says what to do next, and the step where it happens. */
export function nextStep(
  task: TaskRecord | undefined,
  isPlanConfirmed: boolean
): { text: string; step: StepId; action: string; tone: Tone } {
  switch (task?.status) {
    case undefined:
      return {
        text: "Describe the work you need. Planning is free.",
        step: "create",
        action: "Create a task",
        tone: "info",
      };
    case TaskStatus.Draft:
    case TaskStatus.Planned:
    case TaskStatus.AwaitingFunding:
      if (!isPlanConfirmed) {
        return {
          text: "Your plan is ready. Check the final list and press Confirm.",
          step: "create",
          action: "Check the plan",
          tone: "info",
        };
      }
      return {
        text: "You confirmed the plan. Now pay to start the work.",
        step: "pay",
        action: "Go to payment",
        tone: "info",
      };
    case TaskStatus.Funded:
    case TaskStatus.Running:
      return {
        text: "Payment is confirmed. The agents are working on your task.",
        step: "work",
        action: "Watch the agents",
        tone: "info",
      };
    case TaskStatus.Failed:
      return {
        text: isWaitingForRefund(task)
          ? "The work was not delivered. The refund is not finished yet."
          : "The agents could not finish this task.",
        step: "work",
        action: "See what failed",
        tone: "danger",
      };
    case TaskStatus.Submitted:
    case TaskStatus.Approved:
      return {
        text: "The work is ready. Check it, then approve it or raise a dispute.",
        step: "review",
        action: "Review the work",
        tone: "review",
      };
    case TaskStatus.Disputed:
      return {
        text: "A dispute is open. Kleros jurors decide who gets the USDC.",
        step: "dispute",
        action: "See the dispute",
        tone: "warning",
      };
    case TaskStatus.Released:
      return {
        text: "This task is finished. The agent was paid.",
        step: task.dispute ? "dispute" : "review",
        action: "See the result",
        tone: "success",
      };
    case TaskStatus.Refunded:
      if (isUndeliveredRefund(task)) {
        return {
          text: "The work was not delivered, so the USDC went back to the client.",
          step: "work",
          action: "See the refund",
          tone: "neutral",
        };
      }
      return {
        text: "This task is finished. The USDC went back to the client.",
        step: task.dispute ? "dispute" : "review",
        action: "See the result",
        tone: "neutral",
      };
  }
}
