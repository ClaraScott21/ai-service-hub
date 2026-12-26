import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import type { AgentProfile } from "@shared/types";
import { CHAIN_CONFIG } from "@shared/types";

export function MarketplaceCreateTask() {
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [description, setDescription] = useState(
    "Build me an online shoe store with product listings, a shopping cart, and checkout."
  );

  useEffect(() => {
    api
      .listAgents()
      .then((res) => setAgents(res.agents))
      .catch((err: Error) => setError(err.message));
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(
      "Task planning is not wired yet. Member 2 should call api.planTask after the backend implements POST /api/tasks/plan."
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Marketplace / Create Task</h2>
        <p className="text-slate-400 text-sm">
          Starter shell. Load live agents from GET /api/agents. Do not invent agent cards.
        </p>
      </div>
      {error ? <p className="text-amber-300 text-sm">{error}</p> : null}
      <div className="grid gap-3 md:grid-cols-2">
        {agents.map((agent) => (
          <article key={agent.id} className="rounded border border-slate-800 bg-slate-950 p-4">
            <h3 className="font-medium">{agent.name}</h3>
            <p className="text-sm text-slate-400">{agent.description}</p>
            <p className="text-xs text-slate-500 mt-2">
              {agent.category} · {agent.priceUsdc} USDC base units · {agent.walletAddress}
            </p>
          </article>
        ))}
      </div>
      <form onSubmit={onSubmit} className="space-y-3 max-w-2xl">
        <label className="block text-sm">
          Task description
          <textarea
            className="mt-1 w-full rounded bg-slate-900 border border-slate-700 p-3"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <p className="text-xs text-slate-500">
          Client demo wallet: {CHAIN_CONFIG.demoWallets.client}. Payment token: USDC{" "}
          {CHAIN_CONFIG.usdcAddress}.
        </p>
        <button className="rounded bg-cyan-500 px-4 py-2 text-slate-950 font-medium" type="submit">
          Plan task
        </button>
      </form>
    </section>
  );
}
