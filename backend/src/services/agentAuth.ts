import type { Request } from "express";
import { recoverMessageAddress, verifyMessage } from "viem";
import {
  AGENT_AUTH_CLOCK_SKEW_MS,
  AGENT_AUTH_MAX_AGE_MS,
  buildAgentAuthMessage,
  type Address,
  type AgentAuthAction,
  type Hex,
} from "../../../shared/types";
import { HttpError } from "../errors";
import { addressesEqual } from "../validation";

const SIGNATURE_RE = /^0x[a-fA-F0-9]{130}$/;

export interface AgentAuthPayload {
  signature: Hex;
  timestamp: number;
}

function headerValue(req: Request, name: string): string | undefined {
  const value = req.header(name);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function readTimestamp(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

export function readAgentAuthPayload(req: Request): AgentAuthPayload {
  const body = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
  const signatureRaw = body.signature ?? headerValue(req, "x-agent-signature");
  const timestampRaw = body.timestamp ?? headerValue(req, "x-agent-timestamp");

  if (typeof signatureRaw !== "string" || signatureRaw.trim().length === 0) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A wallet signature is required");
  }
  const signature = signatureRaw.trim();
  if (!SIGNATURE_RE.test(signature)) {
    throw new HttpError(401, "INVALID_SIGNATURE", "signature must be a 65-byte hex personal_sign value");
  }

  const timestamp = readTimestamp(timestampRaw);
  if (timestamp === undefined) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A signed timestamp is required");
  }

  return { signature: signature as Hex, timestamp };
}

export function assertFreshAgentAuthTimestamp(timestamp: number, now = Date.now()): void {
  if (!Number.isInteger(timestamp) || timestamp <= 0) {
    throw new HttpError(401, "INVALID_SIGNATURE", "timestamp must be a Unix millisecond integer");
  }
  if (timestamp - now > AGENT_AUTH_CLOCK_SKEW_MS) {
    throw new HttpError(401, "SIGNATURE_EXPIRED", "Signed timestamp is too far in the future");
  }
  if (now - timestamp > AGENT_AUTH_MAX_AGE_MS) {
    throw new HttpError(401, "SIGNATURE_EXPIRED", "Signed timestamp is older than 5 minutes");
  }
}

export async function verifyAgentOwnerSignature(input: {
  action: AgentAuthAction;
  agentId: string;
  walletAddress: Address;
  signature: Hex;
  timestamp: number;
}): Promise<void> {
  assertFreshAgentAuthTimestamp(input.timestamp);
  const message = buildAgentAuthMessage(input.action, input.agentId, input.timestamp);

  let recovered: Address;
  try {
    recovered = await recoverMessageAddress({
      message,
      signature: input.signature,
    });
  } catch {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }

  if (!addressesEqual(recovered, input.walletAddress)) {
    throw new HttpError(
      403,
      "SIGNATURE_WALLET_MISMATCH",
      "Signature was not produced by the agent's registered wallet"
    );
  }

  const valid = await verifyMessage({
    address: input.walletAddress,
    message,
    signature: input.signature,
  });
  if (!valid) {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }
}
