import { CHAIN_CONFIG } from "@shared/types";

export function ExplorerLink({ path, children }: { path: string; children: string }) {
  return (
    <a
      className="break-all text-cyan-400 underline"
      href={`${CHAIN_CONFIG.explorerUrl}/${path}`}
      target="_blank"
      rel="noreferrer"
    >
      {children}
    </a>
  );
}
