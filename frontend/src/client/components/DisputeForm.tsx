import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import { useConfig } from "wagmi";
import type { TaskRecord } from "@shared/types";
import type { ActionContext, ActionResult } from "../lib/taskActions";
import { raiseDisputeWithReason, readArbitrationCost, sendReason } from "../lib/taskActions";
import {
  criteriaOf,
  readReason,
  reasonEvidence,
  reasonProblem,
  saveReason,
  type DisputeReason,
} from "../lib/disputeReason";
import { publicPreviewLink } from "../lib/taskEvidence";
import { paymentErrorText } from "../../lib/payment";
import { ErrorMessage } from "../../components/ErrorMessage";
import {
  FIELD,
  HINT,
  LABEL,
  Notice,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  WARNING_BUTTON,
} from "../../components/ui";

const MAX_LENGTH = 1500;

/** The reason form. With an open dispute it only sends the reason, and never raises again. */
export function DisputeForm({
  task,
  isRaised,
  isDisabled,
  run,
}: {
  task: TaskRecord;
  isRaised: boolean;
  isDisabled: boolean;
  run: (action: (context: ActionContext) => Promise<ActionResult>) => void;
}) {
  const config = useConfig();
  const [reason, setReason] = useState(() => readReason(task));
  const [problem, setProblem] = useState<string | null>(null);
  const criteria = criteriaOf(task);
  const previewLink = publicPreviewLink(task);
  const fee = useQuery({
    queryKey: ["arbitrationCost"],
    queryFn: () => readArbitrationCost(config),
    enabled: !isRaised,
    refetchInterval: 15_000,
    retry: 1,
  });

  function change(part: Partial<DisputeReason>) {
    const next = { ...reason, ...part };
    setReason(next);
    saveReason(task.id, next);
    setProblem(null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (isDisabled) return;
    const found = reasonProblem(reason);
    setProblem(found);
    if (found) return;
    const evidence = reasonEvidence(task, reason);
    if (isRaised) return run((context) => sendReason(context, evidence));
    const shownFee = fee.data;
    if (shownFee !== undefined) {
      run((context) => raiseDisputeWithReason(context, evidence, shownFee));
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <h3 className="text-lg font-semibold text-slate-50">
          {isRaised ? "Send your reason to the jurors" : "Why do you not accept the work?"}
        </h3>
        <p className="mt-1 text-sm text-slate-400">
          {isRaised
            ? "The dispute is open, but the jurors do not have your reason yet. This does not raise a new dispute or pay the Kleros fee again."
            : "Kleros jurors read your answers and decide who gets the USDC. The escrow does not return the fee."}
        </p>
      </div>

      <fieldset disabled={isDisabled} className="min-w-0 space-y-5 disabled:opacity-60">
        <fieldset className="min-w-0">
          <legend className={LABEL}>Which acceptance criteria are not met?</legend>
          <div className="mt-2 space-y-2">
            {criteria.map((line) => (
              <label
                key={line}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-700 bg-slate-950/50 p-3 text-sm text-slate-200"
              >
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-cyan-400"
                  checked={reason.unmet.includes(line)}
                  onChange={(event) =>
                    change({
                      // Keeps the order of the confirmed list.
                      unmet: criteria.filter((item) =>
                        item === line ? event.target.checked : reason.unmet.includes(item)
                      ),
                    })
                  }
                />
                <span className="min-w-0 break-words">{line}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className={LABEL}>
          What result did you expect?
          <textarea
            name="expected"
            className={FIELD}
            rows={2}
            maxLength={MAX_LENGTH}
            placeholder="Example: The cart total changes when I change the quantity."
            value={reason.expected}
            onChange={(event) => change({ expected: event.target.value })}
          />
        </label>
        <label className={LABEL}>
          What result did you get?
          <textarea
            name="actual"
            className={FIELD}
            rows={2}
            maxLength={MAX_LENGTH}
            placeholder="Example: The total stays the same."
            value={reason.actual}
            onChange={(event) => change({ actual: event.target.value })}
          />
        </label>
        <div>
          <label className={LABEL}>
            How can jurors check it?
            <textarea
              name="howToCheck"
              className={FIELD}
              rows={3}
              maxLength={MAX_LENGTH}
              placeholder={"Example:\n1. Add a product to the cart\n2. Change the quantity to 2"}
              value={reason.howToCheck}
              onChange={(event) => change({ howToCheck: event.target.value })}
            />
          </label>
          {previewLink && !reason.howToCheck.includes(previewLink) ? (
            <div className="mt-2 space-y-1.5">
              <button
                type="button"
                className={SECONDARY_BUTTON}
                onClick={() =>
                  change({
                    howToCheck: [reason.howToCheck.trimEnd(), `Open the work: ${previewLink}`]
                      .filter(Boolean)
                      .join("\n"),
                  })
                }
              >
                Add the link to the work
              </button>
              <p className={HINT}>
                This link has your task's access token. Anyone can use it to open the work and read
                the task details and agent messages.
              </p>
            </div>
          ) : null}
        </div>
        <label className={LABEL}>
          Screenshot link
          <input
            name="screenshotLink"
            className={FIELD}
            type="url"
            placeholder="ipfs:// or https://"
            value={reason.screenshotLink}
            onChange={(event) => change({ screenshotLink: event.target.value })}
          />
          <span className={`mt-1.5 block ${HINT}`}>
            Upload the screenshot to a public place first, for example Pinata, and paste its link.
          </span>
        </label>
      </fieldset>

      <details className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3">
        <summary className="cursor-pointer text-sm text-slate-300">
          See the text that jurors will get
        </summary>
        <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-300">
          {reasonEvidence(task, reason).description}
        </p>
      </details>

      <Notice tone="warning">
        This is public and permanent. Anyone can read your request, the criteria, your answers and
        the link, and nobody can change or delete them. Do not write private information.
      </Notice>

      {isRaised ? null : (
        <p className="text-sm text-slate-300">
          Kleros fee now:{" "}
          {fee.data !== undefined
            ? `${formatEther(fee.data)} ETH`
            : fee.error
              ? "unavailable"
              : "loading…"}
        </p>
      )}
      {fee.error && !isRaised ? (
        <ErrorMessage>{`Could not read the Kleros fee. ${paymentErrorText(fee.error)}`}</ErrorMessage>
      ) : null}
      {problem ? <ErrorMessage>{problem}</ErrorMessage> : null}
      <button
        type="submit"
        className={`${isRaised ? PRIMARY_BUTTON : WARNING_BUTTON} w-full sm:w-auto`}
        disabled={isDisabled || (!isRaised && fee.data === undefined)}
      >
        {isRaised ? "Send my reason" : "Pay the fee and raise a dispute"}
      </button>
    </form>
  );
}
