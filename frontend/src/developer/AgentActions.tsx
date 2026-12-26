import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useConfig } from "wagmi";
import { signMessage } from "wagmi/actions";
import type {
  AgentAuthAction,
  AgentProfile,
  RegisterAgentRequest,
  UpdateAgentResponse,
} from "@shared/types";
import { buildAgentAuthMessage } from "@shared/types";
import { ErrorMessage } from "../components/ErrorMessage";
import { DANGER_BUTTON } from "../components/ui";
import { paymentErrorText } from "../lib/payment";
import { AgentForm, agentFormValues } from "./AgentForm";
import { deleteAgent, updateAgent } from "./api";
import { SECONDARY_BUTTON } from "./ui";
import { AGENTS_KEY, PRIVATE_AGENT_KEY } from "./useDeveloperData";

const CHANGE_KEY = ["changeAgent"];

/** Edit and delete for one of the connected wallet's own agents. Each one needs a signature. */
export function AgentActions({
  agent,
  onStart,
  onSaved,
  onDeleted,
}: {
  agent: AgentProfile;
  onStart: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const config = useConfig();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [formProblem, setFormProblem] = useState<string | null>(null);

  const updateList = (change: (agents: AgentProfile[]) => AgentProfile[]) =>
    queryClient.setQueryData<AgentProfile[]>([AGENTS_KEY], (old) => old && change(old));
  const refreshList = () => queryClient.invalidateQueries({ queryKey: [AGENTS_KEY] });

  /** Free signature, not a transaction. The backend accepts it for 5 minutes. */
  async function authorize(action: AgentAuthAction) {
    const timestamp = Date.now();
    const signature = await signMessage(config, {
      account: agent.walletAddress,
      message: buildAgentAuthMessage(action, agent.id, timestamp),
    });
    return { signature, timestamp };
  }

  const save = useMutation({
    mutationKey: CHANGE_KEY,
    networkMode: "always",
    mutationFn: async (changed: Partial<RegisterAgentRequest>): Promise<UpdateAgentResponse> =>
      updateAgent(agent.id, { ...changed, ...(await authorize("update")) }),
    onSuccess: (result) => {
      updateList((agents) => agents.map((item) => (item.id === agent.id ? result.agent : item)));
      // The answer to the owner has the new webhook URL.
      queryClient.setQueryData<AgentProfile>([PRIVATE_AGENT_KEY, agent.id], result.agent);
      setMode("view");
      onSaved();
    },
    onSettled: refreshList,
  });

  const remove = useMutation({
    mutationKey: CHANGE_KEY,
    networkMode: "always",
    mutationFn: async () => deleteAgent(agent.id, await authorize("delete")),
    onSuccess: () => {
      onDeleted();
      updateList((agents) => agents.filter((item) => item.id !== agent.id));
    },
    onSettled: refreshList,
  });

  function open(next: typeof mode) {
    save.reset();
    remove.reset();
    setFormProblem(null);
    setMode(next);
    onStart();
  }
  // Reads the live count, so a fast double click cannot ask for two signatures.
  const isBusy = () => queryClient.isMutating({ mutationKey: CHANGE_KEY }) > 0;

  if (mode === "edit") {
    return (
      <AgentForm
        initial={agentFormValues(agent)}
        submitLabel="Sign and save"
        pendingLabel="Check your wallet…"
        isPending={save.isPending}
        error={formProblem ?? (save.error ? paymentErrorText(save.error) : undefined)}
        urlNote={
          agent.endpointUrl
            ? undefined
            : "The current URL is hidden until you sign. Leave this empty to keep it."
        }
        walletNote="After you save, only the new wallet can edit or delete this agent."
        onCancel={() => open("view")}
        onSubmit={(_, changed) => {
          if (isBusy()) return;
          save.reset();
          const hasChanges = Object.keys(changed).length > 0;
          setFormProblem(hasChanges ? null : "You did not change anything.");
          if (hasChanges) save.mutate(changed);
        }}
      />
    );
  }

  if (mode === "delete") {
    return (
      <div className="space-y-3 rounded-xl border border-rose-800 bg-rose-950/30 p-5 text-sm">
        <h3 className="break-words font-medium">Delete {agent.name}?</h3>
        <p className="text-slate-300">
          You cannot undo this. The portal will no longer show this agent or its earnings. Payments
          in the escrow do not change.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={DANGER_BUTTON}
            disabled={remove.isPending}
            onClick={() => {
              if (!isBusy()) remove.mutate();
            }}
          >
            {remove.isPending ? "Check your wallet…" : "Sign and delete"}
          </button>
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={remove.isPending}
            onClick={() => open("view")}
          >
            Cancel
          </button>
        </div>
        {remove.error ? <ErrorMessage>{paymentErrorText(remove.error)}</ErrorMessage> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" className={SECONDARY_BUTTON} onClick={() => open("edit")}>
        Edit
      </button>
      <button type="button" className={SECONDARY_BUTTON} onClick={() => open("delete")}>
        Delete
      </button>
    </div>
  );
}
