import { CHAIN_CONFIG } from "@shared/types";

export function DisputeProof() {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Dispute Proof</h2>
      <p className="text-slate-400 text-sm">
        Starter shell for Member 2. A dispute is real only after raiseDispute is mined and
        Kleros V2 returns a case ID. Read the arbitration fee from the escrow
        getArbitrationCost(); never hardcode it.
      </p>
      <ul className="text-sm text-slate-300 space-y-1">
        <li>KlerosCore: {CHAIN_CONFIG.kleros.klerosCore}</li>
        <li>Court: {CHAIN_CONFIG.kleros.courtName} (id {CHAIN_CONFIG.kleros.courtId})</li>
        <li>Court UI: {CHAIN_CONFIG.klerosCourtUrl}</li>
        <li>Explorer: {CHAIN_CONFIG.explorerUrl}</li>
      </ul>
      <div className="rounded border border-dashed border-slate-700 p-6 text-slate-500">
        No dispute loaded. Show Arbiscan and Kleros case links from chain data only.
      </div>
    </section>
  );
}
