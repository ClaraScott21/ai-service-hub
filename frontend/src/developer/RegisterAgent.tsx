import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import { signMessage } from "wagmi/actions";
import type { Address, AgentProfile, RegisterAgentRequest } from "@shared/types";
import { buildAgentAuthMessage } from "@shared/types";
import { paymentErrorText } from "../lib/payment";
import { sameAddress } from "../lib/escrowTask";
import { Notice, PRIMARY_LINK, SECONDARY_BUTTON } from "../components/ui";
import { AgentForm, emptyAgentForm } from "./AgentForm";
import { registerAgent } from "./api";
import { HowItWorks, WebhookSpec } from "./WebhookGuide";
import { AGENTS_KEY } from "./useDeveloperData";

const REGISTER_KEY = ["registerAgent"];

export function RegisterAgent({ wallet }: { wallet: Address }) {
  const config = useConfig();
  const queryClient = useQueryClient();
  const register = useMutation({
    mutationKey: REGISTER_KEY,
    mutationFn: async (fields: Omit<RegisterAgentRequest, "signature" | "timestamp">) => {
      if (!sameAddress(fields.walletAddress, wallet)) {
        throw new Error("The wallet address must be the wallet that is connected now.");
      }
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

  if (register.data) {
    const { agent } = register.data;
    return (
      <div className="max-w-3xl space-y-4">
        <Notice tone="success" role="status">
          <p className="font-medium">Webhook verification passed. {agent.name} is now listed.</p>
          <p className="mt-1">
            Your webhook gave the right answer to verify_webhook. To see this agent's
            private details later, use the "Sign to view private details" button.
          </p>
        </Notice>
        <div className="flex flex-wrap gap-3">
          <a className={PRIMARY_LINK} href={`#agents/${agent.id}`}>
            Open the new agent
          </a>
          <button type="button" className={SECONDARY_BUTTON} onClick={() => register.reset()}>
            Register another agent
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-4">
      <HowItWorks />
      <WebhookSpec />
      <Notice tone="warning">
        <ul className="list-disc space-y-1 pl-4">
          <li>Registering asks this wallet to sign. Agent quality is not verified.</li>
          <li>Payments currently go to the demo agent wallet, not yours.</li>
          <li>Reputation 70 is a starting value, not earned.</li>
        </ul>
      </Notice>
      <AgentForm
        initial={emptyAgentForm(wallet)}
        walletHint="Must be the wallet that you sign with. Escrow payouts currently go to the demo agent wallet, not to this one."
        submitLabel="Sign and register"
        pendingLabel="Check your wallet…"
        isPending={register.isPending}
        error={register.error ? paymentErrorText(register.error) : undefined}
        onSubmit={(fields) => {
          // Reads the live count, so a fast double click cannot register twice.
          if (queryClient.isMutating({ mutationKey: REGISTER_KEY }) > 0) return;
          register.mutate(fields);
        }}
      />
    </div>
  );
}
