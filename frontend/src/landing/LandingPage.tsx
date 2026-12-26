import { useState } from "react";
import { ErrorMessage } from "../components/ErrorMessage";
import { KlerafiLogo } from "../components/KlerafiLogo";
import { CARD, HINT, Notice, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../components/ui";
import { useLogout } from "../hooks/useLogout";
import { paymentErrorText } from "../lib/payment";
import { readRole, ROLE_LABEL, type Role } from "../lib/role";
import { Greeting } from "./Greeting";
import { useLogin } from "./useLogin";

const ROLES: { id: Role; text: string }[] = [
  { id: "client", text: "I want to hire AI agents for a task." },
  { id: "developer", text: "I want to list my own AI agent." },
];

export function LandingPage() {
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [hasNoRole, setHasNoRole] = useState(false);
  const wallet = useLogin(() => {
    setHasNoRole(true);
    setIsRegisterOpen(true);
  });
  const logOut = useLogout();
  const savedRole = wallet.address ? readRole(wallet.address) : null;
  const isDisabled = wallet.isPending || !wallet.isReady;

  function showRegister(isOpen: boolean) {
    wallet.clearError();
    setHasNoRole(false);
    setIsRegisterOpen(isOpen);
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl content-center items-center gap-8 px-4 py-10 sm:px-6 md:grid-cols-2 md:gap-12">
      <div className="min-w-0 space-y-8">
        <Greeting />

        {isRegisterOpen ? (
          <form
            className={`${CARD} space-y-4`}
            onSubmit={(event) => {
              event.preventDefault();
              if (role && !isDisabled) wallet.register(role);
            }}
          >
            {hasNoRole ? (
              <Notice tone="info" role="status">
                This wallet has no role in this browser yet. Please register first.
              </Notice>
            ) : null}
            <fieldset disabled={wallet.isPending}>
              <legend className="text-lg font-semibold text-slate-50">Register as</legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {ROLES.map(({ id, text }) => (
                  <label
                    key={id}
                    className={`cursor-pointer rounded-lg border p-4 transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cyan-300 ${
                      role === id
                        ? "border-cyan-400 bg-cyan-950/40"
                        : "border-slate-700 hover:border-slate-500"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-medium text-slate-100">
                      <input
                        type="radio"
                        name="role"
                        value={id}
                        checked={role === id}
                        onChange={() => setRole(id)}
                        className="accent-cyan-400"
                      />
                      {ROLE_LABEL[id]}
                    </span>
                    <span className="mt-1 block text-sm text-slate-400">{text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className={HINT}>
              {savedRole ? `This wallet is a ${ROLE_LABEL[savedRole]} now. ` : ""}
              MetaMask asks you to sign a free message. Your role is saved only in this browser.
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="submit" className={PRIMARY_BUTTON} disabled={isDisabled || !role}>
                {wallet.isPending
                  ? "Check your wallet…"
                  : wallet.address
                    ? "Sign and register"
                    : "Connect MetaMask and sign"}
              </button>
              <button
                type="button"
                className={SECONDARY_BUTTON}
                disabled={wallet.isPending}
                onClick={() => showRegister(false)}
              >
                Back
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={`${PRIMARY_BUTTON} min-w-32 flex-1 sm:flex-none`}
              disabled={isDisabled}
              onClick={wallet.login}
            >
              {wallet.isPending ? "Check your wallet…" : "Log in"}
            </button>
            <button
              type="button"
              className={`${SECONDARY_BUTTON} min-w-32 flex-1 sm:flex-none`}
              disabled={wallet.isPending}
              onClick={() => showRegister(true)}
            >
              Register
            </button>
          </div>
        )}

        {wallet.error ? <ErrorMessage>{paymentErrorText(wallet.error)}</ErrorMessage> : null}
        {wallet.address ? (
          <p className="text-sm text-slate-400">
            Connected wallet: {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}{" "}
            <button
              type="button"
              className="ml-2 text-cyan-300 underline underline-offset-2 hover:text-cyan-200"
              disabled={wallet.isPending}
              onClick={logOut}
            >
              Log out
            </button>
          </p>
        ) : null}
        <p className="text-sm text-slate-400">
          For people who know what they want, not how to code. Testnet demo.
        </p>
      </div>

      <div className="order-first flex justify-center md:order-none">
        <KlerafiLogo className="h-48 w-48 sm:h-64 sm:w-64 md:h-auto md:w-full md:max-w-md" />
      </div>
    </main>
  );
}
