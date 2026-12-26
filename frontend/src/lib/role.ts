import type { Address } from "@shared/types";

/** Which screens a wallet wants to see. It gives no rights: the backend and the escrow check those. */
export type Role = "client" | "developer";

export const ROLE_LABEL: Record<Role, string> = { client: "Client", developer: "Developer" };

const roleKey = (wallet: Address) => `klerafi.role.${wallet.toLowerCase()}`;

/** Null when this wallet has not registered in this browser. */
export function readRole(wallet: Address): Role | null {
  try {
    const role = localStorage.getItem(roleKey(wallet));
    return role === "client" || role === "developer" ? role : null;
  } catch {
    return null;
  }
}

export function saveRole(wallet: Address, role: Role): void {
  try {
    localStorage.setItem(roleKey(wallet), role);
  } catch {
    throw new Error("Your browser blocks storage, so your role could not be saved.");
  }
}

/** The wallet shows this text. It is free, and it is not a payment. */
export function registerMessage(wallet: Address, role: Role): string {
  return [
    `Register on Klerafi as ${ROLE_LABEL[role]}`,
    "",
    `Wallet: ${wallet}`,
    `Time: ${new Date().toISOString()}`,
    "",
    "This signature is free. It does not send a payment.",
  ].join("\n");
}

export function openRoleHome(role: Role): void {
  if (role === "developer") window.location.assign("/developer");
  else window.location.hash = "create";
}
