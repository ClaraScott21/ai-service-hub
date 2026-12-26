import type { AgentProfile } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";
import { formatUsdcPrice } from "../../lib/format";

export function AgentCard({ agent }: { agent: AgentProfile }) {
  return (
    <article className="flex flex-col rounded border border-slate-800 bg-slate-950 p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-medium">{agent.name}</h4>
        <span className="whitespace-nowrap font-semibold text-cyan-400">
          {formatUsdcPrice(agent.priceUsdc)}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-400">{agent.description}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {agent.capabilities.map((capability) => (
          <li key={capability} className="rounded bg-slate-800 px-2 py-1 text-xs text-slate-300">
            {capability}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-400">
        Status: {agent.status} · Reputation: {agent.reputation} ·{" "}
        <a
          className="underline"
          href={`${CHAIN_CONFIG.explorerUrl}/address/${agent.walletAddress}`}
          target="_blank"
          rel="noreferrer"
        >
          Wallet {agent.walletAddress.slice(0, 6)}…{agent.walletAddress.slice(-4)}
        </a>
      </p>
    </article>
  );
}
