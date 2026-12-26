import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Address, AgentProfile } from "@shared/types";
import { paymentErrorText } from "../lib/payment";
import { AgentForm, emptyAgentForm } from "./AgentForm";
import { registerAgent } from "./api";
import { AGENTS_KEY } from "./useDeveloperData";

const REGISTER_KEY = ["registerAgent"];

export function RegisterAgent({
  wallet,
  onRegistered,
}: {
  wallet: Address;
  onRegistered: (agentId: string) => void;
}) {
  const queryClient = useQueryClient();
  const register = useMutation({
    mutationKey: REGISTER_KEY,
    mutationFn: registerAgent,
    // Lets the detail page show the agent at once. The refetch below then confirms it.
    onSuccess: ({ agent }) =>
      queryClient.setQueryData<AgentProfile[]>([AGENTS_KEY], (old) => old && [...old, agent]),
    // Also after an error: the backend may have saved the agent before the answer was lost.
    onSettled: () => queryClient.invalidateQueries({ queryKey: [AGENTS_KEY] }),
  });

  return (
    <div className="max-w-3xl space-y-4">
      <ul className="list-disc space-y-1 rounded-xl border border-amber-800 bg-amber-950/40 p-4 pl-8 text-sm text-amber-200">
        <li>Wallet ownership and agent quality are not verified.</li>
        <li>Payments currently go to the demo agent wallet, not yours.</li>
        <li>Reputation 70 is a starting value, not earned.</li>
      </ul>
      <AgentForm
        initial={emptyAgentForm(wallet)}
        submitLabel="Register agent"
        pendingLabel="Registering…"
        isPending={register.isPending}
        error={register.error ? paymentErrorText(register.error) : undefined}
        onSubmit={(fields) => {
          // Reads the live count, so a fast double click cannot register twice.
          if (queryClient.isMutating({ mutationKey: REGISTER_KEY }) > 0) return;
          // Runs only while this form is open, so it never pulls the user off another page.
          register.mutate(fields, { onSuccess: ({ agent }) => onRegistered(agent.id) });
        }}
      />
    </div>
  );
}
