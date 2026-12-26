import type { AgentProfile } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";
import { Badge, LINK } from "../../components/ui";
import { formatUsdcPrice } from "../../lib/format";

export function AgentCard({ agent }: { agent: AgentProfile }) {
  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className="min-w-0 break-words font-medium text-slate-50">{agent.name}</h4>
        <span className="whitespace-nowrap font-semibold text-cyan-300">
          {formatUsdcPrice(agent.priceUsdc)}
        </span>
      </div>
      <p className="mt-1 break-words text-sm text-slate-400">{agent.description}</p>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {agent.capabilities.map((capability) => (
          <li key={capability} className="max-w-full break-words rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
            {capability}
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
        <Badge tone="neutral">{agent.status}</Badge>
        <span>Reputation {agent.reputation}</span>
        <a
          className={LINK}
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
