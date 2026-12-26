import { erc20Abi } from "viem";
import { useAccount, useBalance, useReadContract } from "wagmi";
import { CHAIN_CONFIG } from "@shared/types";

const REFRESH_MS = 15_000;

/** Live Arbitrum Sepolia balances, even if the wallet is on another network. */
export function useBalances() {
  const { address } = useAccount();

  const eth = useBalance({
    address,
    chainId: CHAIN_CONFIG.chainId,
    query: { enabled: !!address, refetchInterval: REFRESH_MS },
  });

  const usdc = useReadContract({
    address: CHAIN_CONFIG.usdcAddress,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: CHAIN_CONFIG.chainId,
    query: { enabled: !!address, refetchInterval: REFRESH_MS },
  });

  return {
    eth: { value: eth.data?.value, isError: eth.isError },
    usdc: { value: usdc.data, isError: usdc.isError },
  };
}
