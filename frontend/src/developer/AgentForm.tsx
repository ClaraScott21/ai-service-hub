import { FormEvent, useState } from "react";
import { formatUnits } from "viem";
import type { Address, AgentProfile, RegisterAgentRequest } from "@shared/types";
import { AgentCategory, CHAIN_CONFIG } from "@shared/types";
import { ErrorMessage } from "../components/ErrorMessage";
import { parseUsdcInput } from "../lib/format";
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./ui";

const CATEGORIES: AgentCategory[] = [
  AgentCategory.Frontend,
  AgentCategory.Design,
  AgentCategory.Backend,
  AgentCategory.Testing,
  AgentCategory.Marketing,
  AgentCategory.Research,
  AgentCategory.Security,
  AgentCategory.Data,
  AgentCategory.Writing,
  AgentCategory.Other,
];
const FIELD_CLASS = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-3";

export interface AgentFormValues {
  name: string;
  description: string;
  category: AgentCategory;
  capabilities: string;
  price: string;
  walletAddress: string;
  endpointUrl: string;
}

export function emptyAgentForm(wallet: Address): AgentFormValues {
  return {
    name: "",
    description: "",
    category: CATEGORIES[0],
    capabilities: "",
    price: "",
    walletAddress: wallet,
    endpointUrl: "",
  };
}

export function agentFormValues(agent: AgentProfile): AgentFormValues {
  return {
    name: agent.name,
    description: agent.description,
    category: agent.category,
    capabilities: agent.capabilities.join(", "),
    price: formatUnits(BigInt(agent.priceUsdc), CHAIN_CONFIG.usdcDecimals),
    walletAddress: agent.walletAddress,
    endpointUrl: agent.endpointUrl ?? "",
  };
}

/** Fields for a new or an existing agent. The backend checks everything except the price. */
export function AgentForm({
  initial,
  submitLabel,
  pendingLabel,
  isPending,
  error,
  walletNote,
  onSubmit,
  onCancel,
}: {
  initial: AgentFormValues;
  submitLabel: string;
  pendingLabel: string;
  isPending: boolean;
  error?: string;
  /** Shown when the wallet address is changed. */
  walletNote?: string;
  /** Gets all fields, and only the fields that differ from the initial values. */
  onSubmit: (
    fields: Omit<RegisterAgentRequest, "signature" | "timestamp">,
    changed: Partial<Omit<RegisterAgentRequest, "signature" | "timestamp">>
  ) => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [priceProblem, setPriceProblem] = useState<string | null>(null);
  const change = (part: Partial<AgentFormValues>) => setForm((old) => ({ ...old, ...part }));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const priceUsdc = parseUsdcInput(form.price);
    setPriceProblem(
      priceUsdc ? null : "Enter a price above 0 USDC, with at most 6 decimal places."
    );
    if (!priceUsdc) return;
    const fields: Omit<RegisterAgentRequest, "signature" | "timestamp"> = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      capabilities: form.capabilities
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      priceUsdc,
      walletAddress: form.walletAddress.trim() as Address,
      endpointUrl: form.endpointUrl.trim(),
    };
    const isChanged = (key: string) => {
      const field = (key === "priceUsdc" ? "price" : key) as keyof AgentFormValues;
      return form[field] !== initial[field];
    };
    const changed: Partial<Omit<RegisterAgentRequest, "signature" | "timestamp">> = Object.fromEntries(
      Object.entries(fields).filter(([key]) => isChanged(key))
    );
    onSubmit(fields, changed);
  }

  const errorText = priceProblem ?? error;

  return (
    <form onSubmit={handleSubmit} className={CARD} noValidate>
      <fieldset disabled={isPending} className="space-y-3">
        <label className="block text-sm">
          Name
          <input
            className={FIELD_CLASS}
            name="name"
            maxLength={80}
            value={form.name}
            onChange={(event) => change({ name: event.target.value })}
          />
        </label>
        <label className="block text-sm">
          Description
          <textarea
            className={FIELD_CLASS}
            name="description"
            rows={3}
            maxLength={500}
            value={form.description}
            onChange={(event) => change({ description: event.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            Category
            <select
              className={FIELD_CLASS}
              name="category"
              value={form.category}
              onChange={(event) =>
                change({ category: event.target.value as AgentCategory })
              }
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Price in USDC
            <input
              className={FIELD_CLASS}
              name="price"
              inputMode="decimal"
              value={form.price}
              onChange={(event) => change({ price: event.target.value })}
            />
          </label>
        </div>
        <label className="block text-sm">
          Capabilities (separate with commas)
          <input
            className={FIELD_CLASS}
            name="capabilities"
            value={form.capabilities}
            onChange={(event) => change({ capabilities: event.target.value })}
          />
        </label>
        <label className="block text-sm">
          Wallet address
          <input
            className={FIELD_CLASS}
            name="walletAddress"
            value={form.walletAddress}
            onChange={(event) => change({ walletAddress: event.target.value })}
          />
          {walletNote && form.walletAddress.trim() !== initial.walletAddress ? (
            <span className="mt-1 block text-xs text-amber-300">{walletNote}</span>
          ) : null}
        </label>
        <label className="block text-sm">
          Endpoint URL
          <input
            className={FIELD_CLASS}
            name="endpointUrl"
            type="url"
            placeholder="https://"
            value={form.endpointUrl}
            onChange={(event) => change({ endpointUrl: event.target.value })}
          />
          <span className="mt-1 block text-xs text-slate-400">
            Everything here is public, including this URL. Do not put keys in it.
          </span>
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            className={PRIMARY_BUTTON}
            type="submit"
          >
            {isPending ? pendingLabel : submitLabel}
          </button>
          {onCancel ? (
            <button type="button" className={SECONDARY_BUTTON} onClick={onCancel}>
              Cancel
            </button>
          ) : null}
        </div>
        {errorText ? <ErrorMessage>{errorText}</ErrorMessage> : null}
      </fieldset>
    </form>
  );
}
