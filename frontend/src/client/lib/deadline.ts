import type { TaskRecord } from "@shared/types";
import { TaskStatus } from "@shared/types";
import { ESCROW_ABI } from "../../config/escrow";

export type DeliveryMinutes = NonNullable<TaskRecord["deliveryMinutes"]>;

export const DELIVERY_OPTIONS: { minutes: DeliveryMinutes; label: string }[] = [
  { minutes: 10, label: "10 min" },
  { minutes: 30, label: "30 min" },
  { minutes: 60, label: "1 hour" },
];
export const DEFAULT_DELIVERY_MINUTES: DeliveryMinutes = 30;

export const deadlineLabel = (minutes: DeliveryMinutes) =>
  DELIVERY_OPTIONS.find((option) => option.minutes === minutes)?.label ?? `${minutes} min`;

/** False until the team deploys an escrow with refundFailedTask. The backend checks this too. */
export const ESCROW_CAN_REFUND = ESCROW_ABI.some(
  (item) => item.type === "function" && item.name === "refundFailedTask"
);

/** Refunded because no work was delivered, not because of a Kleros ruling. */
export const isUndeliveredRefund = (task: TaskRecord) =>
  task.status === TaskStatus.Refunded && !task.dispute;

/** The work failed or was late, and the USDC is not back yet. */
export const isWaitingForRefund = (task: TaskRecord) =>
  task.status === TaskStatus.Failed && !!task.deliveryDeadline;
