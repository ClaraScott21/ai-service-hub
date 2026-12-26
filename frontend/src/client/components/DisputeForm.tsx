import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import { useConfig } from "wagmi";
import type { ActionContext, ActionResult } from "../lib/taskActions";
import { raiseDispute, readArbitrationCost } from "../lib/taskActions";
import { evidenceLinkProblem } from "../../lib/evidence";
import { paymentErrorText } from "../../lib/payment";
import { ErrorMessage } from "../../components/ErrorMessage";
import { FIELD, LABEL, Notice, SECONDARY_BUTTON, WARNING_BUTTON } from "../../components/ui";

export function DisputeForm({
  isDisabled,
  run,
  getPreviewLink,
}: {
  isDisabled: boolean;
  /** Link to the delivered work. Empty when there is no public link. */
  getPreviewLink: () => string;
  run: (action: (context: ActionContext) => Promise<ActionResult>) => void;
}) {
  const config = useConfig();
  const [link, setLink] = useState("");
  const [filledLink, setFilledLink] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fee = useQuery({
    queryKey: ["arbitrationCost"],
    queryFn: () => readArbitrationCost(config),
    refetchInterval: 15_000,
    retry: 1,
  });

  /** Only fills the form. It keeps a link that the client already typed. */
  function fillFromTask() {
    const previewLink = getPreviewLink();
    setFilledLink(previewLink);
    setProblem(null);
    if (!link.trim()) setLink(previewLink);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const shownFee = fee.data;
    if (isDisabled || shownFee === undefined) return;
    const linkProblem = evidenceLinkProblem(link.trim());
    setProblem(linkProblem);
    if (!linkProblem) run((context) => raiseDispute(context, link, shownFee));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <h4 className="font-semibold text-slate-100">Raise a dispute</h4>
      <p className="text-sm text-slate-400">
        Kleros jurors decide who gets the USDC. The escrow does not return the fee.
      </p>
      <button
        type="button"
        className={SECONDARY_BUTTON}
        disabled={isDisabled}
        onClick={fillFromTask}
      >
        Fill from my task
      </button>
      <Notice tone="warning">
        The evidence link becomes public and cannot be deleted. The preview link has your task's
        access token, so anyone can use it to open the work and read the task details and agent
        messages.
      </Notice>
      {filledLink === "" ? (
        <Notice tone="info" role="status">
          There is no public link to the work. Upload a screenshot to Pinata and paste its ipfs://
          link below.
        </Notice>
      ) : null}
      {filledLink && link ? (
        <Notice tone="info" role="status">
          {link === filledLink
            ? "The preview link was added. Open it in a private window to check that it works."
            : "Your own evidence link is used, not the preview link."}
        </Notice>
      ) : null}
      <label className={LABEL}>
        Evidence link (required)
        <input
          className={FIELD}
          type="url"
          placeholder="https:// or ipfs://"
          value={link}
          disabled={isDisabled}
          onChange={(event) => setLink(event.target.value)}
        />
      </label>
      <p className="text-sm text-slate-300">
        Kleros fee now:{" "}
        {fee.data !== undefined ? `${formatEther(fee.data)} ETH` : fee.error ? "unavailable" : "loading…"}
      </p>
      {fee.error ? (
        <ErrorMessage>{`Could not read the Kleros fee. ${paymentErrorText(fee.error)}`}</ErrorMessage>
      ) : null}
      {problem ? <ErrorMessage>{problem}</ErrorMessage> : null}
      <button
        type="submit"
        className={`${WARNING_BUTTON} w-full sm:w-auto`}
        disabled={isDisabled || fee.data === undefined}
      >
        Pay the fee and raise a dispute
      </button>
    </form>
  );
}
