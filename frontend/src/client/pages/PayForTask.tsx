import type { TaskRecord } from "@shared/types";
import { CARD, H3, Notice, PageHeader, SECONDARY_BUTTON } from "../../components/ui";
import { formatUsdcPrice } from "../../lib/format";
import { CurrentTaskGate } from "../components/CurrentTaskGate";
import { PaymentPanel } from "../components/PaymentPanel";
import { TaskStatusBadge } from "../components/TaskStatusBadge";
import { usePlanConfirmation } from "../hooks/usePlanConfirmation";

function Payment({ task, onOpenPlan }: { task: TaskRecord; onOpenPlan: () => void }) {
  const { isConfirmed } = usePlanConfirmation(task);
  return (
    <div className={`${CARD} mx-auto max-w-2xl space-y-6`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h3 className={H3}>{task.fundTxHash ? "Price" : "You pay"}</h3>
          <TaskStatusBadge status={task.status} />
        </div>
        <div className="sm:text-right">
          <p className="text-3xl font-semibold text-cyan-300">
            {task.quotedPriceUsdc ? formatUsdcPrice(task.quotedPriceUsdc) : "No price returned"}
          </p>
          <p className="text-xs text-slate-400">Your budget: {formatUsdcPrice(task.budgetUsdc)}</p>
        </div>
      </div>
      <div>
        <h4 className="text-sm font-semibold text-slate-100">Final acceptance criteria</h4>
        <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-slate-950/60 p-4 text-sm text-slate-300">
          {task.acceptanceCriteria}
        </p>
      </div>
      {!task.fundTxHash && !isConfirmed ? (
        <Notice tone="warning">
          <p>Check your plan and confirm the final list before you pay.</p>
          <button type="button" className={`${SECONDARY_BUTTON} mt-3`} onClick={onOpenPlan}>
            Back to the plan
          </button>
        </Notice>
      ) : null}
      <PaymentPanel task={task} isFinalListAccepted={isConfirmed} />
    </div>
  );
}

export function PayForTask({ onOpenPlan }: { onOpenPlan: () => void }) {
  return (
    <section className="space-y-6">
      <PageHeader title="Pay" subtitle="Check the price and the final list, then pay into the escrow." />
      <CurrentTaskGate>
        {(task) => <Payment key={task.id} task={task} onOpenPlan={onOpenPlan} />}
      </CurrentTaskGate>
    </section>
  );
}
