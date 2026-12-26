import type { AgentProfile, TaskRecord } from "@shared/types";
import { useIsPaying } from "../hooks/usePayment";
import { formatUsdcPrice } from "../../lib/format";
import { Badge, CARD, H3, Notice, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../../components/ui";
import { deadlineLabel, ESCROW_CAN_REFUND } from "../lib/deadline";
import { TaskStatusBadge } from "./TaskStatusBadge";

/** Shows a plan exactly as the backend returned it. */
export function PlanSummary({
  task,
  agents,
  connectedAddress,
  isFinalListAccepted,
  onFinalListAcceptedChange,
}: {
  task: TaskRecord;
  agents: AgentProfile[];
  connectedAddress?: string;
  /** The payment step must stay blocked while this is false. */
  isFinalListAccepted: boolean;
  onFinalListAcceptedChange: (accepted: boolean) => void;
}) {
  const isPaying = useIsPaying();
  const isOtherWallet =
    !!connectedAddress && connectedAddress.toLowerCase() !== task.clientWallet.toLowerCase();

  return (
    <section id="plan" className={`${CARD} scroll-mt-4 space-y-6`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h3 className={H3}>{task.fundTxHash ? "Your plan" : "Check your plan"}</h3>
          <TaskStatusBadge status={task.status} />
        </div>
        <div className="sm:text-right">
          <p className="text-2xl font-semibold text-cyan-300">
            {task.quotedPriceUsdc ? formatUsdcPrice(task.quotedPriceUsdc) : "No price returned"}
          </p>
          <p className="text-xs text-slate-400">Your budget: {formatUsdcPrice(task.budgetUsdc)}</p>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-slate-100">Task</h4>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-300">
          {task.description}
        </p>
        {task.deliveryMinutes ? (
          <p className="mt-2 text-sm text-slate-300">
            Deadline: {deadlineLabel(task.deliveryMinutes)} after payment
            {ESCROW_CAN_REFUND || task.fundTxHash ? "" : " (not active with the live contract yet)"}
          </p>
        ) : null}
      </div>

      <div>
        <h4 className="text-sm font-semibold text-slate-100">Who does what</h4>
        <ul className="mt-2 space-y-2">
          {task.selectedAgents.map((agentId) => {
            const agent = agents.find((item) => item.id === agentId);
            const subtasks = task.subtasks.filter((item) => item.assignedAgent === agentId);
            return (
              <li key={agentId} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="min-w-0 break-words font-medium">{agent?.name ?? agentId}</span>
                  {agent ? (
                    <span className="whitespace-nowrap text-slate-300">
                      {formatUsdcPrice(agent.priceUsdc)}
                    </span>
                  ) : null}
                </div>
                {subtasks.length > 0 ? (
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-400">
                    {subtasks.map((subtask) => (
                      <li key={subtask.id}>{subtask.description}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">Added by the backend. No subtask listed.</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-slate-100">Final acceptance criteria</h4>
        <div className="mt-2">
          <Notice tone="warning">
            Read this again. The Orchestrator can add items to your list. This final list is the one
            used to judge the work.
          </Notice>
        </div>
        <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-slate-950/60 p-4 text-sm text-slate-300">
          {task.acceptanceCriteria}
        </p>
        {!task.fundTxHash ? (
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            {isFinalListAccepted ? (
              <>
                <Badge tone="success">✓ You confirmed this list</Badge>
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  disabled={isPaying}
                  onClick={() => onFinalListAcceptedChange(false)}
                >
                  Undo
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
                  disabled={isPaying}
                  onClick={() => onFinalListAcceptedChange(true)}
                >
                  Confirm
                </button>
                <p className="text-sm text-slate-300">
                  I accept this final list. My work will be judged by it.
                </p>
              </>
            )}
          </div>
        ) : null}
      </div>

      {isOtherWallet ? (
        <Notice tone="warning">
          This plan belongs to another wallet ({task.clientWallet.slice(0, 6)}…
          {task.clientWallet.slice(-4)}). Connect that wallet, or make a new plan.
        </Notice>
      ) : null}
    </section>
  );
}
