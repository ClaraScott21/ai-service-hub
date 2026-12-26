import { useState } from "react";
import { useAccount, useConnect, useDisconnect, useChainId } from "wagmi";
import { CHAIN_CONFIG } from "@shared/types";

export function useWallet() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();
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
    disconnect,
  };
}
