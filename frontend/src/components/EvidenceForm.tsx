import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { Address, Hex } from "@shared/types";
import { evidenceLinkProblem, submitEvidence } from "../lib/evidence";
import { paymentErrorText } from "../lib/payment";
import { ErrorMessage } from "./ErrorMessage";
import { ExplorerLink } from "./ExplorerLink";

export function EvidenceForm({ taskId, sender }: { taskId: string; sender: Address }) {
  const config = useConfig();
  const [link, setLink] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<Hex | null>(null);

  const submit = useMutation({
    networkMode: "always",
    mutationFn: (evidence: string) =>
      submitEvidence(config, sender, taskId, evidence, setTxHash),
    onSuccess: () => setLink(""),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submit.isPending) return;
    submit.reset();
    setTxHash(null);
    const evidence = link.trim();
    const linkProblem = evidenceLinkProblem(evidence);
    setProblem(linkProblem);
    if (!linkProblem) submit.mutate(evidence);
  }

  const errorText = problem ?? (submit.error ? paymentErrorText(submit.error) : null);

  return (
    <form onSubmit={onSubmit} className="space-y-3 border-t border-slate-800 pt-3" noValidate>
      <label className="block text-sm">
        Evidence link
        <input
          className="mt-1 w-full rounded border border-slate-700 bg-slate-900 p-3"
          type="url"
          placeholder="https:// or ipfs://"
          value={link}
          disabled={submit.isPending}
          onChange={(event) => setLink(event.target.value)}
        />
      </label>
      <p className="text-xs text-slate-400">
        This saves the link in the escrow contract's public record. It cannot be deleted. It may not
        show on the Kleros case page.
      </p>
      <button
        className="rounded bg-violet-400 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
        type="submit"
        disabled={submit.isPending}
      >
        {submit.isPending ? "Working…" : "Submit evidence"}
      </button>
      {submit.isPending ? (
        <p className="text-sm text-violet-300" role="status">
          {txHash ? "Waiting for the network to confirm…" : "Check your wallet…"}
        </p>
      ) : null}
      {submit.isSuccess ? (
        <p className="text-sm text-emerald-300" role="status">
          Evidence saved on the blockchain.
        </p>
      ) : null}
      {errorText ? <ErrorMessage>{errorText}</ErrorMessage> : null}
      {txHash ? (
        <p className="text-sm">
          Transaction: <ExplorerLink path={`tx/${txHash}`}>{txHash}</ExplorerLink>
        </p>
      ) : null}
    </form>
  );
}
