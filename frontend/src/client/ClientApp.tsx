import { useEffect, useRef } from "react";
import { useAccount } from "wagmi";
import { Layout } from "./components/Layout";
import { useCurrentTask } from "./context/CurrentTaskContext";
import { useStep } from "./hooks/useStep";
import { useTask } from "./hooks/useTask";
import { stageOf, type StepId } from "./lib/taskStatus";
import { MarketplaceCreateTask } from "./pages/MarketplaceCreateTask";
import { LiveAgentRun } from "./pages/LiveAgentRun";
import { PayForTask } from "./pages/PayForTask";
import { ResultPreview } from "./pages/ResultPreview";
import { DisputeProof } from "./pages/DisputeProof";

export function ClientApp() {
  const [step, openStep] = useStep();
  const { taskId } = useCurrentTask();
  const { address } = useAccount();
  const { data: task } = useTask(taskId);

  // Moves on when the task's real status moves on. It only moves a client who is on the step that
  // just finished, so looking back at an older step is never interrupted.
  const last = useRef<{ taskId: string; stage: StepId } | null>(null);
  const stage = task ? stageOf(task) : null;
  const loadedTaskId = task?.id;
  useEffect(() => {
    if (!loadedTaskId || !stage) return;
    const before = last.current;
    last.current = { taskId: loadedTaskId, stage };
    if (before?.taskId === loadedTaskId && before.stage !== stage && before.stage === step) {
      openStep(stage);
    }
  }, [loadedTaskId, stage, step, openStep]);

  return (
    <Layout step={step} onOpenStep={openStep}>
      {/* Stays loaded, so the chat is still there after a look at another step. */}
      <div hidden={step !== "create"}>
        <MarketplaceCreateTask key={address ?? "none"} onPlanConfirmed={() => openStep("pay")} />
      </div>
      {step === "pay" ? <PayForTask onOpenPlan={() => openStep("create")} /> : null}
      {step === "work" ? <LiveAgentRun /> : null}
      {step === "review" ? <ResultPreview onOpenDispute={() => openStep("dispute")} /> : null}
      {step === "dispute" ? <DisputeProof /> : null}
    </Layout>
  );
}
