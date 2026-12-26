import { useEffect, useState } from "react";
import type { TaskRecord } from "@shared/types";
import { TaskStatus } from "@shared/types";
import { ExplorerLink } from "../../components/ExplorerLink";
import { CARD, HINT, Notice } from "../../components/ui";
import { deadlineLabel, isUndeliveredRefund, isWaitingForRefund } from "../lib/deadline";

function useSecondsLeft(deadline: string): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000));
}

function Countdown({ deadline }: { deadline: string }) {
  const left = useSecondsLeft(deadline);
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(left / 3600);
  const clock = `${hours ? `${hours}:` : ""}${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`;
  return (
    <div className={`${CARD} flex flex-wrap items-center justify-between gap-x-6 gap-y-2`}>
      <div className="min-w-0">
        <p className="font-medium text-slate-100">
          {left ? "Time left to deliver" : "The time is over"}
        </p>
        <p className={HINT}>
          {left
            ? `If the work is not submitted by ${new Date(deadline).toLocaleTimeString()}, the USDC goes back to the client.`
            : "The backend is checking the escrow. This page updates by itself."}
        </p>
      </div>
      <p
        role="timer"
        className={`text-3xl font-semibold tabular-nums ${left > 60 ? "text-cyan-300" : "text-amber-300"}`}
      >
        {clock}
      </p>
    </div>
  );
}

/** The deadline and the refund. "Refunded" comes only from the backend, after the escrow shows it. */
export function DeadlineStatus({ task }: { task: TaskRecord }) {
  const refundLink = task.refundTxHash ? (
    <ExplorerLink path={`tx/${task.refundTxHash}`}>{task.refundTxHash}</ExplorerLink>
  ) : null;

  if (isUndeliveredRefund(task)) {
    return (
      <Notice tone="success" role="status">
        <p>Refunded. The work was not delivered, so the USDC went back to the client.</p>
        {refundLink ? <p className="mt-1">Transaction: {refundLink}</p> : null}
      </Notice>
    );
  }
  if (isWaitingForRefund(task)) {
    return (
      <Notice tone="warning" role="status">
        <p>
          The work was not delivered. The USDC is not back yet.{" "}
          {refundLink
            ? "The last refund transaction is not confirmed as successful."
            : "No refund transaction was sent yet."}{" "}
          The backend tries again while this page is open.
        </p>
        {refundLink ? <p className="mt-1">Transaction: {refundLink}</p> : null}
      </Notice>
    );
  }
  if (task.status !== TaskStatus.Funded && task.status !== TaskStatus.Running) return null;
  if (task.deliveryDeadline) return <Countdown deadline={task.deliveryDeadline} />;
  if (!task.deliveryMinutes) return null;
  return (
    <Notice tone="neutral">
      Your {deadlineLabel(task.deliveryMinutes)} deadline is not active for this task, because the
      escrow contract could not confirm that it supports refunds for late work.
    </Notice>
  );
}
