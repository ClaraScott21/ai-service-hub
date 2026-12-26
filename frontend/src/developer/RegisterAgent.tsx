import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import { signMessage } from "wagmi/actions";
import type { Address, AgentProfile, RegisterAgentRequest } from "@shared/types";
import { buildAgentAuthMessage } from "@shared/types";
import { paymentErrorText } from "../lib/payment";
import { Notice } from "../components/ui";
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
  const config = useConfig();
  const queryClient = useQueryClient();
  const register = useMutation({
    mutationKey: REGISTER_KEY,
    mutationFn: async (fields: Omit<RegisterAgentRequest, "signature" | "timestamp">) => {
      const timestamp = Date.now();
      const signature = await signMessage(config, {
        account: fields.walletAddress,
        message: buildAgentAuthMessage("register", fields.walletAddress, timestamp),
      });
      return registerAgent({ ...fields, signature, timestamp });
    },
    // Lets the detail page show the agent at once. The refetch below then confirms it.
    onSuccess: ({ agent }) =>
      queryClient.setQueryData<AgentProfile[]>([AGENTS_KEY], (old) => old && [...old, agent]),
    // Also after an error: the backend may have saved the agent before the answer was lost.
    onSettled: () => queryClient.invalidateQueries({ queryKey: [AGENTS_KEY] }),
  });

  return (
    <div className="max-w-3xl space-y-4">
      <Notice tone="warning">
        <ul className="list-disc space-y-1 pl-4">
          <li>Registering asks this wallet to sign. Agent quality is not verified.</li>
          <li>Payments currently go to the demo agent wallet, not yours.</li>
          <li>Reputation 70 is a starting value, not earned.</li>
        </ul>
      </Notice>
      <AgentForm
        initial={emptyAgentForm(wallet)}
        submitLabel="Sign and register"
        pendingLabel="Check your wallet…"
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
