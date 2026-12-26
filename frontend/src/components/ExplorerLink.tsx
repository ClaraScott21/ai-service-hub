import { CHAIN_CONFIG } from "@shared/types";
import { LINK } from "./ui";

/** Shortens a long hash or address on screen. The full value is in the tooltip and the link. */
export function ExplorerLink({ path, children }: { path: string; children: string }) {
  const isLong = /^0x[0-9a-fA-F]{20,}$/.test(children);
  return (
    <a
      className={`break-all ${LINK}`}
      href={`${CHAIN_CONFIG.explorerUrl}/${path}`}
      title={children}
      target="_blank"
      rel="noreferrer"
    >
      {isLong ? `${children.slice(0, 8)}…${children.slice(-6)}` : children}
    </a>
  );
}
