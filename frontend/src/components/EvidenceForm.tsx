import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import type { Address, Hex } from "@shared/types";
import { evidenceProblem, submitEvidence, type EvidenceInput } from "../lib/evidence";
import { paymentErrorText } from "../lib/payment";
import { ErrorMessage } from "./ErrorMessage";
import { ExplorerLink } from "./ExplorerLink";
import { FIELD, HINT, LABEL, Loading, Notice, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./ui";

const EMPTY: EvidenceInput = { name: "", description: "", fileURI: "" };

export function EvidenceForm({
  taskId,
  sender,
  getTaskEvidence,
}: {
  taskId: string;
  sender: Address;
  /** Adds the "Fill from my task" button. An empty fileURI means there is no public link. */
  getTaskEvidence?: () => Pick<EvidenceInput, "description" | "fileURI">;
}) {
  const config = useConfig();
  const [evidence, setEvidence] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<Hex | null>(null);
  const [filledLink, setFilledLink] = useState<string | null>(null);

  const submit = useMutation({
    networkMode: "always",
    mutationFn: (input: EvidenceInput) =>
      submitEvidence(config, sender, taskId, input, setTxHash),
    onSuccess: () => {
      setEvidence(EMPTY);
      setFilledLink(null);
    },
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

  /** Only fills the form. It keeps text and a link that the user already typed. */
  function fillFromTask() {
    if (!getTaskEvidence) return;
    const { description, fileURI } = getTaskEvidence();
    setEvidence((old) => ({
      ...old,
      description: old.description.includes(description)
        ? old.description
        : [old.description.trim(), description].filter(Boolean).join("\n\n"),
      fileURI: old.fileURI.trim() ? old.fileURI : fileURI,
    }));
    setFilledLink(fileURI);
    setProblem(null);
  }

  const errorText = problem ?? (submit.error ? paymentErrorText(submit.error) : null);

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <h4 className="text-lg font-semibold text-slate-50">Send evidence</h4>
      {getTaskEvidence ? (
        <div className="space-y-3 text-sm">
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={submit.isPending}
            onClick={fillFromTask}
          >
            Fill from my task
          </button>
          <Notice tone="warning">
            If you submit, the text and the link become public and cannot be deleted. The preview
            link has your task's access token, so anyone can use it to open the work and read the
            task details and agent messages. Check everything first.
          </Notice>
          {filledLink === "" ? (
            <Notice tone="info" role="status">
              There is no public link to the work. Upload a screenshot to Pinata and paste its
              ipfs:// link below.
            </Notice>
          ) : null}
          {filledLink && evidence.fileURI ? (
            <Notice tone="info" role="status">
              {evidence.fileURI === filledLink
                ? "The preview link was added. Open it in a private window to check that it works."
                : "Your own evidence link is used, not the preview link."}
            </Notice>
          ) : null}
        </div>
      ) : null}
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
          rows={getTaskEvidence ? 8 : 3}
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
