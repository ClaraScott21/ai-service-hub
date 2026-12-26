import type { AgentProfile, TaskRecord } from "@shared/types";
import { useIsPaying } from "../hooks/usePayment";
import { formatUsdcPrice } from "../../lib/format";
import { PaymentPanel } from "./PaymentPanel";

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
    <section className="space-y-5 rounded border border-cyan-800 bg-slate-950 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Your plan</h3>
          <p className="text-xs text-slate-400 break-all">
            {task.id} · Status: {task.status.replace(/_/g, " ")}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold text-cyan-400">
            {task.quotedPriceUsdc ? formatUsdcPrice(task.quotedPriceUsdc) : "No price returned"}
          </p>
          <p className="text-xs text-slate-400">Your budget: {formatUsdcPrice(task.budgetUsdc)}</p>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-medium">Task</h4>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-300">
          {task.description}
        </p>
      </div>

      <div>
        <h4 className="text-sm font-medium">Who does what</h4>
        <ul className="mt-2 space-y-2">
          {task.selectedAgents.map((agentId) => {
            const agent = agents.find((item) => item.id === agentId);
            const subtasks = task.subtasks.filter((item) => item.assignedAgent === agentId);
            return (
              <li key={agentId} className="rounded border border-slate-800 p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{agent?.name ?? agentId}</span>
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
        <h4 className="text-sm font-medium">Final acceptance criteria</h4>
        <p className="mt-1 text-xs text-amber-300">
          Read this again. The Orchestrator can add items to your list. This final list is the one
          used to judge the work.
        </p>
        <p className="mt-2 whitespace-pre-wrap break-words rounded bg-slate-900 p-3 text-sm text-slate-300">
          {task.acceptanceCriteria}
        </p>
        {!task.fundTxHash ? (
          <label className="mt-3 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={isFinalListAccepted}
              disabled={isPaying}
              onChange={(event) => onFinalListAcceptedChange(event.target.checked)}
            />
            I accept this final list. My work will be judged by it.
          </label>
        ) : null}
      </div>

      {isOtherWallet ? (
        <p className="text-sm text-amber-300">
          This plan belongs to another wallet ({task.clientWallet.slice(0, 6)}…
          {task.clientWallet.slice(-4)}). Connect that wallet, or make a new plan.
        </p>
      ) : null}
      <PaymentPanel key={task.id} task={task} isFinalListAccepted={isFinalListAccepted} />
    </section>
  );
}
