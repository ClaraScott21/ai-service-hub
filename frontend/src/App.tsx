import { useState } from "react";
import { Layout, ViewId } from "./components/Layout";
import { MarketplaceCreateTask } from "./pages/MarketplaceCreateTask";
import { LiveAgentRun } from "./pages/LiveAgentRun";
import { ResultPreview } from "./pages/ResultPreview";
import { DisputeProof } from "./pages/DisputeProof";
import { DeveloperPortal } from "./pages/DeveloperPortal";

export default function App() {
  const isDeveloperPortal = /^\/developer\/?$/.test(window.location.pathname);
  return isDeveloperPortal ? <DeveloperPortal /> : <ClientApp />;
}

function ClientApp() {
  const [view, setView] = useState<ViewId>("marketplace");

  return (
    <Layout view={view} onViewChange={setView}>
      {view === "marketplace" ? <MarketplaceCreateTask /> : null}
      {view === "run" ? <LiveAgentRun /> : null}
      {view === "preview" ? <ResultPreview /> : null}
      {view === "dispute" ? <DisputeProof /> : null}
    </Layout>
  );
}
