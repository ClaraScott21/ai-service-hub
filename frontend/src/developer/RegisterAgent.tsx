import { FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Address, AgentProfile } from "@shared/types";
import { AgentCategory } from "@shared/types";
import { ErrorMessage } from "../components/ErrorMessage";
import { parseUsdcInput } from "../lib/format";
import { registerAgent } from "./api";
import { CARD, PRIMARY_BUTTON } from "./ui";
import { AGENTS_KEY } from "./useDeveloperData";

const CATEGORIES: AgentCategory[] = [
  AgentCategory.Frontend,
  AgentCategory.Design,
  AgentCategory.Backend,
  AgentCategory.Testing,
];
const FIELD_CLASS = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-3";
const REGISTER_KEY = ["registerAgent"];

interface RegisterAgentProps {
  wallet: Address;
  onRegistered: (agentId: string) => void;
}

function RegisterForm({ wallet, onRegistered }: RegisterAgentProps) {
  const queryClient = useQueryClient();
  const empty = {
    name: "",
    description: "",
    category: CATEGORIES[0],
    capabilities: "",
    price: "",
    walletAddress: wallet as string,
    endpointUrl: "",
  };
  const [form, setForm] = useState(empty);
  const [priceProblem, setPriceProblem] = useState<string | null>(null);

  const register = useMutation({
    mutationKey: REGISTER_KEY,
    mutationFn: registerAgent,
    // Lets the detail page show the agent at once. The refetch below then confirms it.
    onSuccess: ({ agent }) =>
      queryClient.setQueryData<AgentProfile[]>([AGENTS_KEY], (old) => old && [...old, agent]),
    // Also after an error: the backend may have saved the agent before the answer was lost.
    onSettled: () => queryClient.invalidateQueries({ queryKey: [AGENTS_KEY] }),
  });

  const change = (part: Partial<typeof form>) => setForm((old) => ({ ...old, ...part }));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    // Reads the live count, so a fast double click cannot register twice.
    if (queryClient.isMutating({ mutationKey: REGISTER_KEY }) > 0) return;
    register.reset();
    const priceUsdc = parseUsdcInput(form.price);
    setPriceProblem(
      priceUsdc ? null : "Enter a price above 0 USDC, with at most 6 decimal places."
    );
    if (!priceUsdc) return;
    // The backend checks every other field and returns the exact problem.
    register.mutate(
      {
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
      },
      // Runs only while this form is open, so it never pulls the user off another page.
      { onSuccess: ({ agent }) => onRegistered(agent.id) }
    );
  }

  const errorText = priceProblem ?? register.error?.message;

  return (
    <form
      onSubmit={onSubmit}
      className={CARD}
      noValidate
    >
      <fieldset disabled={register.isPending} className="space-y-3">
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
            Everything here is public, including this URL. Do not put keys in it. You cannot edit or
            delete an agent here yet.
          </span>
        </label>
        <button
          className={PRIMARY_BUTTON}
          type="submit"
        >
          {register.isPending ? "Registering…" : "Register agent"}
        </button>
        {errorText ? <ErrorMessage>{errorText}</ErrorMessage> : null}
      </fieldset>
    </form>
  );
}

export function RegisterAgent(props: RegisterAgentProps) {
  return (
    <div className="max-w-3xl space-y-4">
      <ul className="list-disc space-y-1 rounded-xl border border-amber-800 bg-amber-950/40 p-4 pl-8 text-sm text-amber-200">
        <li>Wallet ownership and agent quality are not verified.</li>
        <li>Payments currently go to the demo agent wallet, not yours.</li>
        <li>Reputation 70 is a starting value, not earned.</li>
      </ul>
      <RegisterForm {...props} />
    </div>
  );
}
