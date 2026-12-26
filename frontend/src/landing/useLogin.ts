import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAccount, useConfig } from "wagmi";
import { connect, getAccount, signMessage } from "wagmi/actions";
import type { Address } from "@shared/types";
import { openRoleHome, readRole, registerMessage, saveRole, type Role } from "../lib/role";

const LOGIN_KEY = ["landingLogin"];

/** Log in and register. Both can open MetaMask, so call them only from a click. */
export function useLogin(onNoRole: () => void) {
  const config = useConfig();
  const queryClient = useQueryClient();
  const { address, status } = useAccount();

  /** Opens MetaMask only when no wallet is connected yet. */
  async function connectWallet(): Promise<Address> {
    const current = getAccount(config);
    if (current.status === "connected") return current.address;
    if (!window.ethereum) {
      throw new Error("No wallet found. Install MetaMask, then reload this page.");
    }
    const { accounts } = await connect(config, { connector: config.connectors[0] });
    return accounts[0];
  }

  const login = useMutation({
    mutationKey: LOGIN_KEY,
    networkMode: "always",
    retry: false,
    mutationFn: async () => readRole(await connectWallet()),
    onSuccess: (role) => (role ? openRoleHome(role) : onNoRole()),
  });

  const register = useMutation({
    mutationKey: LOGIN_KEY,
    networkMode: "always",
    retry: false,
    mutationFn: async (role: Role) => {
      const wallet = await connectWallet();
      await signMessage(config, { account: wallet, message: registerMessage(wallet, role) });
      saveRole(wallet, role);
      return role;
    },
    onSuccess: openRoleHome,
  });

  // Reads the live count, so a fast double click cannot open MetaMask twice.
  const isBusy = () => queryClient.isMutating({ mutationKey: LOGIN_KEY }) > 0;

  return {
    address,
    /** After a page refresh, a wallet cannot sign until it has connected again. */
    isReady: status === "connected" || status === "disconnected",
    isPending: login.isPending || register.isPending,
    error: login.error ?? register.error,
    login: () => {
      if (isBusy()) return;
      register.reset();
      login.mutate();
    },
    register: (role: Role) => {
      if (isBusy()) return;
      login.reset();
      register.mutate(role);
    },
    clearError: () => {
      login.reset();
      register.reset();
    },
  };
}
