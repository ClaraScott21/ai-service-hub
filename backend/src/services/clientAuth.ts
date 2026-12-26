import { recoverMessageAddress, verifyMessage } from "viem";
import {
  buildClientPlanMessage,
  type Address,
  type Hex,
} from "../../../shared/types";
import { HttpError } from "../errors";
import { addressesEqual } from "../validation";
import { assertFreshAgentAuthTimestamp } from "./agentAuth";

const SIGNATURE_RE = /^0x[a-fA-F0-9]{130}$/;

export async function verifyClientPlanSignature(input: {
  clientWallet: Address;
  signature: unknown;
  timestamp: unknown;
}): Promise<void> {
  if (typeof input.signature !== "string" || !SIGNATURE_RE.test(input.signature.trim())) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A wallet signature is required to plan a task");
  }
  const timestamp =
    typeof input.timestamp === "number"
      ? input.timestamp
      : typeof input.timestamp === "string" && input.timestamp.trim()
        ? Number(input.timestamp)
        : NaN;
  if (!Number.isFinite(timestamp)) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A signed timestamp is required");
  }
  assertFreshAgentAuthTimestamp(timestamp);

  const signature = input.signature.trim() as Hex;
  const message = buildClientPlanMessage(input.clientWallet, timestamp);
  let recovered: Address;
  try {
    recovered = await recoverMessageAddress({ message, signature });
  } catch {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }
  if (!addressesEqual(recovered, input.clientWallet)) {
    throw new HttpError(403, "SIGNATURE_WALLET_MISMATCH", "Signature was not produced by the client wallet");
  }
  const valid = await verifyMessage({
    address: input.clientWallet,
    message,
    signature,
  });
  if (!valid) {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }
}
