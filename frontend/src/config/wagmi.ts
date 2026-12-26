import { http, createConfig } from "wagmi";
import { arbitrumSepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { CHAIN_CONFIG } from "@shared/types";

const rpcUrl =
  import.meta.env.VITE_ARBITRUM_SEPOLIA_RPC_URL || CHAIN_CONFIG.rpcUrl;

export const wagmiConfig = createConfig({
  chains: [arbitrumSepolia],
  connectors: [injected()],
  transports: {
    [arbitrumSepolia.id]: http(rpcUrl),
  },
});

export const ARBITRUM_SEPOLIA_CHAIN_ID = CHAIN_CONFIG.chainId;
