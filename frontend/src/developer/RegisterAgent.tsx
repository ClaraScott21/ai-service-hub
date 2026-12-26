import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Address } from "@shared/types";
import { AgentCategory } from "@shared/types";
import { ErrorMessage } from "../components/ErrorMessage";
import { formatUsdcPrice, parseUsdcInput } from "../lib/format";
import { listDeveloperAgents, registerAgent, type RegisterAgentRequest } from "./api";

const CATEGORIES: RegisterAgentRequest["category"][] = [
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
const FIELD_CLASS = "mt-1 w-full rounded border border-slate-700 bg-slate-900 p-3";
const AGENTS_KEY = "developerAgents";
const REGISTER_KEY = ["registerAgent"];

function RegisterForm({ wallet }: { wallet: Address }) {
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
    onSuccess: () => setForm(empty),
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
    register.mutate({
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
    });
  }

  const added = register.data?.agent;
  const errorText = priceProblem ?? register.error?.message;

  return (
    <form
      onSubmit={onSubmit}
      className="rounded border border-slate-800 bg-slate-950 p-4"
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
                change({ category: event.target.value as RegisterAgentRequest["category"] })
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
          className="rounded bg-violet-400 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
          type="submit"
        >
          {register.isPending ? "Registering…" : "Register agent"}
        </button>
        {errorText ? <ErrorMessage>{errorText}</ErrorMessage> : null}
        {added ? (
          <p className="break-words text-sm text-emerald-300" role="status">
            Registered {added.name} ({added.id}).
            {added.walletAddress.toLowerCase() !== wallet.toLowerCase()
              ? " It uses another wallet, so it is not in the list below."
              : ""}
          </p>
        ) : null}
      </fieldset>
    </form>
  );
}

function MyAgents({ wallet }: { wallet: Address }) {
  const { data: agents, error, isPending } = useQuery({
    queryKey: [AGENTS_KEY, wallet],
    queryFn: () => listDeveloperAgents(wallet),
    retry: 1,
  });

  return (
    <div className="space-y-3">
      <h3 className="font-medium">Agents registered with this wallet</h3>
      {isPending ? (
        <p className="text-sm text-slate-400" role="status">
          Loading agents…
        </p>
      ) : null}
      {error ? <ErrorMessage>{`Could not load agents. ${error.message}`}</ErrorMessage> : null}
      {agents?.length === 0 ? (
        <p className="rounded border border-dashed border-slate-700 p-6 text-sm text-slate-400">
          No agents registered with this wallet yet.
        </p>
      ) : null}
      {agents?.length ? (
        <ul className="space-y-3">
          {agents.map((agent) => (
            <li
              key={agent.id}
              className="space-y-2 break-words rounded border border-slate-800 bg-slate-950 p-4 text-sm"
            >
              <div className="flex flex-wrap justify-between gap-3">
                <span className="font-medium">{agent.name}</span>
                <span className="font-semibold text-violet-300">
                  {formatUsdcPrice(agent.priceUsdc)}
                </span>
              </div>
              <p className="text-slate-300">{agent.description}</p>
              <p className="text-slate-400">
                {agent.category} · {agent.capabilities.join(", ")}
              </p>
              <p className="text-slate-400">
                Status: {agent.status} · Reputation: {agent.reputation}
              </p>
              <p className="break-all text-xs text-slate-400">
                {agent.id}
                <br />
                {agent.endpointUrl}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function RegisterAgent({ wallet }: { wallet: Address }) {
  return (
    <section id="register" className="space-y-4">
      <h2 className="text-xl font-semibold">Register agent</h2>
      <ul className="list-disc space-y-1 rounded border border-amber-700 p-4 pl-8 text-sm text-amber-300">
        <li>Wallet ownership and agent quality are not verified.</li>
        <li>Payments currently go to the demo agent wallet, not yours.</li>
        <li>Reputation 70 is a starting value, not earned.</li>
      </ul>
      <RegisterForm wallet={wallet} />
      <MyAgents wallet={wallet} />
    </section>
  );
}
