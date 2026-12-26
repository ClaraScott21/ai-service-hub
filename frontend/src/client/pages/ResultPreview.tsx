import { TaskStatus } from "@shared/types";
import { CurrentTaskGate } from "../components/CurrentTaskGate";
import { ErrorMessage } from "../../components/ErrorMessage";
import { ReviewPanel } from "../components/ReviewPanel";
import { StorePreview } from "../components/StorePreview";

export function ResultPreview({ onOpenDispute }: { onOpenDispute: () => void }) {
  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <h2 className="text-xl font-semibold">Result Preview</h2>
      <CurrentTaskGate>
        {(task) => (
          <>
            <p>
              Task status:{" "}
              <span className="font-semibold text-cyan-400">{task.status.replace(/_/g, " ")}</span>
            </p>
            {task.status === TaskStatus.Failed ? (
              <ErrorMessage>This task failed, so there is no finished work to review.</ErrorMessage>
            ) : null}
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Delivered work</h3>
              <StorePreview task={task} />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Final acceptance criteria</h3>
              <p className="whitespace-pre-wrap break-words rounded bg-slate-900 p-4 text-sm text-slate-300">
                {task.acceptanceCriteria}
              </p>
            </div>
            <div className="space-y-3">
              <h3 className="text-lg font-semibold">Your decision</h3>
              <ReviewPanel key={task.id} task={task} onOpenDispute={onOpenDispute} />
            </div>
          </>
        )}
      </CurrentTaskGate>
    </section>
  );
}
