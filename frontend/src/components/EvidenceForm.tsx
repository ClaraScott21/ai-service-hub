import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { Address, Hex } from "@shared/types";
import { evidenceProblem, submitEvidence, type EvidenceInput } from "../lib/evidence";
import { paymentErrorText } from "../lib/payment";
import { ErrorMessage } from "./ErrorMessage";
import { ExplorerLink } from "./ExplorerLink";

const EMPTY: EvidenceInput = { name: "", description: "", fileURI: "" };
const FIELD_CLASS = "mt-1 w-full rounded border border-slate-700 bg-slate-900 p-3";

export function EvidenceForm({ taskId, sender }: { taskId: string; sender: Address }) {
  const config = useConfig();
  const [evidence, setEvidence] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<Hex | null>(null);

  const submit = useMutation({
    networkMode: "always",
    mutationFn: (input: EvidenceInput) =>
      submitEvidence(config, sender, taskId, input, setTxHash),
    onSuccess: () => setEvidence(EMPTY),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submit.isPending) return;
    submit.reset();
    setTxHash(null);
    const inputProblem = evidenceProblem(evidence);
    setProblem(inputProblem);
    if (!inputProblem) submit.mutate(evidence);
  }

  const change = (part: Partial<EvidenceInput>) => setEvidence((old) => ({ ...old, ...part }));

  const errorText = problem ?? (submit.error ? paymentErrorText(submit.error) : null);

  return (
    <form onSubmit={onSubmit} className="space-y-3 border-t border-slate-800 pt-3" noValidate>
      <h4 className="font-medium">Send evidence</h4>
      <label className="block text-sm">
        Title
        <input
          className={FIELD_CLASS}
          value={evidence.name}
          disabled={submit.isPending}
          onChange={(event) => change({ name: event.target.value })}
        />
      </label>
      <label className="block text-sm">
        Description
        <textarea
          className={FIELD_CLASS}
          rows={3}
          value={evidence.description}
          disabled={submit.isPending}
          onChange={(event) => change({ description: event.target.value })}
        />
      </label>
      <label className="block text-sm">
        Evidence link
        <input
          className={FIELD_CLASS}
          type="url"
          placeholder="ipfs:// or https://"
          value={evidence.fileURI}
          disabled={submit.isPending}
          onChange={(event) => change({ fileURI: event.target.value })}
        />
        <span className="mt-1 block text-xs text-slate-400">
          An ipfs:// link works best. Kleros may not open an https:// link as a file, so it is also
          added to your description.
        </span>
      </label>
      <p className="text-xs text-amber-300">
        This sends your evidence to the Kleros evidence contract. It is public and cannot be deleted.
        It can take a minute to show on the Kleros case page.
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
          Evidence saved in the Kleros evidence contract.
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
