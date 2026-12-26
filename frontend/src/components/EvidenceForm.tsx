import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { Address, Hex } from "@shared/types";
import { evidenceProblem, submitEvidence, type EvidenceInput } from "../lib/evidence";
import { paymentErrorText } from "../lib/payment";
import { ErrorMessage } from "./ErrorMessage";
import { ExplorerLink } from "./ExplorerLink";
import { FIELD, HINT, LABEL, Loading, Notice, PRIMARY_BUTTON } from "./ui";

const EMPTY: EvidenceInput = { name: "", description: "", fileURI: "" };

export function EvidenceForm({
  taskId,
  sender,
}: {
  taskId: string;
  sender: Address;
}) {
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
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <h4 className="text-lg font-semibold text-slate-50">Send evidence</h4>
      <label className={LABEL}>
        Title
        <input
          className={FIELD}
          value={evidence.name}
          disabled={submit.isPending}
          onChange={(event) => change({ name: event.target.value })}
        />
      </label>
      <label className={LABEL}>
        Description
        <textarea
          className={FIELD}
          rows={3}
          value={evidence.description}
          disabled={submit.isPending}
          onChange={(event) => change({ description: event.target.value })}
        />
      </label>
      <label className={LABEL}>
        Evidence link
        <input
          className={FIELD}
          type="url"
          placeholder="ipfs:// or https://"
          value={evidence.fileURI}
          disabled={submit.isPending}
          onChange={(event) => change({ fileURI: event.target.value })}
        />
        <span className={`mt-1.5 block ${HINT}`}>
          An ipfs:// link works best. Kleros may not open an https:// link as a file, so it is also
          added to your description.
        </span>
      </label>
      <p className={HINT}>
        This sends your evidence to the Kleros evidence contract. It is public and cannot be deleted.
        It can take a minute to show on the Kleros case page.
      </p>
      <button
        className={`${PRIMARY_BUTTON} w-full sm:w-auto`}
        type="submit"
        disabled={submit.isPending}
      >
        {submit.isPending ? "Working…" : "Submit evidence"}
      </button>
      {submit.isPending ? (
        <Loading>{txHash ? "Waiting for the network to confirm…" : "Check your wallet…"}</Loading>
      ) : null}
      {submit.isSuccess ? (
        <Notice tone="success" role="status">
          Evidence saved in the Kleros evidence contract.
        </Notice>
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
