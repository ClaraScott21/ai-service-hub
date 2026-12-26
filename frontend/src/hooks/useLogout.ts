import { useDisconnect } from "wagmi";

/** Disconnects the wallet in the app and opens the landing page. The saved role stays. */
export function useLogout(): () => void {
  const { disconnect } = useDisconnect({
    mutation: {
      // It must be here and not in the disconnect call, because the portal's header is replaced
      // when the wallet disconnects. Loading the page again also clears private data from memory.
      onSettled: () => window.location.assign("/"),
    },
  });
  return () => disconnect();
}
