import { useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { CHAIN_CONFIG } from "@shared/types";

export function useWallet() {
  // useAccount gives the wallet's real network. useChainId only gives the app's network.
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const {
    switchChain,
    isPending: isSwitching,
    error: switchError,
    reset: resetSwitch,
  } = useSwitchChain();
  const [localError, setLocalError] = useState<string | null>(null);

  return {
    address,
    isConnected,
    isPending,
    chainId,
    isCorrectChain: chainId === CHAIN_CONFIG.chainId,
    connectError: localError || error?.message || null,
    connectInjected: () => {
      setLocalError(null);
      if (typeof window !== "undefined" && !window.ethereum) {
        setLocalError("No injected wallet found. Install MetaMask and switch to Arbitrum Sepolia.");
        return;
      }
      const connector = connectors[0];
      if (!connector) {
        setLocalError("No wallet connector is available.");
        return;
      }
      connect(
        { connector },
        {
          onError: (err) => setLocalError(err.message),
        }
      );
    },
    isSwitching,
    switchError: switchError?.message.split("\n")[0] || null,
    switchToArbitrumSepolia: () => switchChain({ chainId: CHAIN_CONFIG.chainId }),
    disconnect: () => {
      resetSwitch();
      disconnect();
    },
  };
}
