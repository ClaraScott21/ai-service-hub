import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import { useConfig } from "wagmi";
import type { ActionContext, ActionResult } from "../lib/taskActions";
import { raiseDispute, readArbitrationCost } from "../lib/taskActions";
import { evidenceLinkProblem } from "../../lib/evidence";
import { paymentErrorText } from "../../lib/payment";
import { ErrorMessage } from "../../components/ErrorMessage";

export function DisputeForm({
  isDisabled,
  run,
}: {
  isDisabled: boolean;
  run: (action: (context: ActionContext) => Promise<ActionResult>) => void;
}) {
  const config = useConfig();
  const [link, setLink] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const fee = useQuery({
    queryKey: ["arbitrationCost"],
    queryFn: () => readArbitrationCost(config),
    refetchInterval: 15_000,
    retry: 1,
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const shownFee = fee.data;
    if (isDisabled || shownFee === undefined) return;
    const linkProblem = evidenceLinkProblem(link.trim());
    setProblem(linkProblem);
    if (!linkProblem) run((context) => raiseDispute(context, link, shownFee));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <h4 className="font-medium">Raise a dispute</h4>
      <p className="text-sm text-slate-400">
        Kleros jurors decide who gets the USDC. The escrow does not return the fee.
      </p>
      <label className="block text-sm">
        Evidence link (required)
        <input
          className="mt-1 w-full rounded border border-slate-700 bg-slate-900 p-3"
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
        className="rounded bg-amber-400 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
        disabled={isDisabled || fee.data === undefined}
      >
        Pay the fee and raise a dispute
      </button>
    </form>
  );
}
