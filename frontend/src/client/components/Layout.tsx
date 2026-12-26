import { ReactNode } from "react";
import { useCurrentTask } from "../context/CurrentTaskContext";
import { CHAIN_CONFIG } from "@shared/types";
import { WalletControls } from "../../components/WalletControls";

const VIEWS = [
  { id: "marketplace", label: "Marketplace / Create Task" },
  { id: "run", label: "Live Agent Run" },
  { id: "preview", label: "Result Preview" },
  { id: "dispute", label: "Dispute Proof" },
] as const;

export type ViewId = (typeof VIEWS)[number]["id"];

export function Layout({
  view,
  onViewChange,
  children,
}: {
  view: ViewId;
  onViewChange: (view: ViewId) => void;
  children: ReactNode;
}) {
  const { taskId } = useCurrentTask();

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-cyan-400">ETHChiangmai 26</p>
          <h1 className="text-2xl font-semibold">AgentTrust</h1>
          <p className="text-sm text-slate-400">
            Arbitrum Sepolia · USDC escrow · Kleros V2 Court {CHAIN_CONFIG.kleros.courtId}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <WalletControls />
          <p className="text-xs text-slate-500">Current task: {taskId ?? "none yet"}</p>
        </div>
      </header>
      <nav className="flex flex-wrap gap-2 px-6 py-3 border-b border-slate-800">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            className={`rounded px-3 py-2 text-sm ${
              view === item.id ? "bg-cyan-500 text-slate-950" : "bg-slate-900 text-slate-200"
            }`}
            onClick={() => onViewChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <main className="px-6 py-6">{children}</main>
    </div>
  );
}
