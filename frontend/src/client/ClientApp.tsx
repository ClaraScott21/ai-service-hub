import { useState } from "react";
import { Layout, ViewId } from "./components/Layout";
import { MarketplaceCreateTask } from "./pages/MarketplaceCreateTask";
import { LiveAgentRun } from "./pages/LiveAgentRun";
import { ResultPreview } from "./pages/ResultPreview";
import { DisputeProof } from "./pages/DisputeProof";

export function ClientApp() {
  const [view, setView] = useState<ViewId>("marketplace");

  return (
    <Layout view={view} onViewChange={setView}>
      {/* Stays loaded, so the chat is still there after a look at another step. */}
      <div hidden={view !== "marketplace"}>
        <MarketplaceCreateTask />
      </div>
      {view === "run" ? <LiveAgentRun /> : null}
      {view === "preview" ? <ResultPreview onOpenDispute={() => setView("dispute")} /> : null}
      {view === "dispute" ? <DisputeProof /> : null}
    </Layout>
  );
}
