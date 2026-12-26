import { TaskStatus } from "@shared/types";
import { CurrentTaskGate } from "../components/CurrentTaskGate";
import { ErrorMessage } from "../../components/ErrorMessage";
import { CARD, H3, PageHeader } from "../../components/ui";
import { ReviewPanel } from "../components/ReviewPanel";
import { StorePreview } from "../components/StorePreview";

export function ResultPreview({ onOpenDispute }: { onOpenDispute: () => void }) {
  return (
    <section className="space-y-6">
      <PageHeader
        title="Review the work"
        subtitle="Compare the delivered work with your list. Then approve it or raise a dispute."
      />
      <CurrentTaskGate>
        {(task) => (
          <>
            {task.status === TaskStatus.Failed ? (
              <ErrorMessage>This task failed, so there is no finished work to review.</ErrorMessage>
            ) : null}
            <div className={`${CARD} space-y-4`}>
              <h3 className={H3}>Delivered work</h3>
              <StorePreview task={task} />
            </div>
            <div className={`${CARD} space-y-4`}>
              <h3 className={H3}>Final acceptance criteria</h3>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
                {task.acceptanceCriteria}
              </p>
            </div>
            <div className={`${CARD} space-y-4`}>
              <h3 className={H3}>Your decision</h3>
              <ReviewPanel key={task.id} task={task} onOpenDispute={onOpenDispute} />
            </div>
          </>
        )}
      </CurrentTaskGate>
    </section>
  );
}
