import { useAccount } from "wagmi";
import type { Address } from "@shared/types";
import { useWallet } from "../hooks/useWallet";
import { AgentsTab } from "./AgentsTab";
import { DeveloperLayout } from "./DeveloperLayout";
import { DisputesTab } from "./DisputesTab";
import { EarningsTab } from "./EarningsTab";
import { JobDetails } from "./JobDetails";
import { JobsTab } from "./JobsTab";
import { OverviewTab } from "./OverviewTab";
import { Empty, SignPrompt } from "./ui";
import { useDeveloperData } from "./useDeveloperData";
import { useHashRoute } from "./useHashRoute";

function Dashboard({ wallet }: { wallet: Address }) {
  const { tab, detail } = useHashRoute();
  const data = useDeveloperData(wallet);
  // The page of one agent needs only that agent's signature. The register form needs none.
  const agentDetail = tab === "agents" ? detail : "";
  const agentIds = data.myAgents
    .map((agent) => agent.id)
    .filter((id) => !agentDetail || id === agentDetail);

  return (
    <DeveloperLayout activeTab={tab}>
      <SignPrompt data={data} agentIds={agentIds} />
      {tab === "overview" ? <OverviewTab data={data} /> : null}
      {tab === "agents" ? <AgentsTab data={data} detail={detail} /> : null}
      {tab === "jobs" ? (
        detail ? (
          <JobDetails data={data} jobId={detail} />
        ) : (
          <JobsTab data={data} />
        )
      ) : null}
      {tab === "earnings" ? <EarningsTab data={data} /> : null}
      {tab === "disputes" ? <DisputesTab data={data} /> : null}
    </DeveloperLayout>
  );
}

export function DeveloperPortal() {
  const wallet = useWallet();
  const { status } = useAccount();

  if (wallet.address && wallet.isCorrectChain) {
    return <Dashboard key={wallet.address} wallet={wallet.address} />;
  }
  return (
    <DeveloperLayout activeTab={null}>
      <Empty>
        {wallet.address
          ? "Your wallet is on another network. Switch to Arbitrum Sepolia to continue."
          : status === "reconnecting"
            ? "Connecting your wallet…"
            : "Connect your wallet to see your agents and jobs."}
      </Empty>
    </DeveloperLayout>
  );
}
