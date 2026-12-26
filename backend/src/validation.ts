import { HttpError } from "./errors";
import type { Address, Hex } from "../../shared/types";

const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;
const USDC_RE = /^[0-9]+$/;

export function jsonObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

export function requireString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} is required`);
  }
  return value.trim();
}

export function requireBoundedString(value: unknown, field: string, maxLength: number): string {
  const text = requireString(value, field);
  if (text.length > maxLength) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} must be at most ${maxLength} characters`);
  }
  return text;
}

export function requireAddress(value: unknown, field: string): Address {
  const text = requireString(value, field);
  if (!ADDRESS_RE.test(text)) {
    throw new HttpError(400, "INVALID_ADDRESS", `${field} must be a 20-byte hex address`);
  }
  return text as Address;
}

export function requireTxHash(value: unknown, field: string): Hex {
  const text = requireString(value, field);
  if (!TX_HASH_RE.test(text)) {
    throw new HttpError(400, "INVALID_TX_HASH", `${field} must be a 32-byte transaction hash`);
  }
  return text as Hex;
}

export function requireUsdcAmount(value: unknown, field: string): string {
  const text = requireString(value, field);
  if (!USDC_RE.test(text)) {
    throw new HttpError(
      400,
      "INVALID_USDC_AMOUNT",
      `${field} must be a USDC base-unit integer string`
    );
  }
  if (BigInt(text) <= 0n) {
    throw new HttpError(400, "INVALID_USDC_AMOUNT", `${field} must be greater than zero`);
  }
  return text;
}

export function requireTaskId(value: unknown): string {
  const text = requireString(value, "taskId");
  if (!/^task_[a-zA-Z0-9-]+$/.test(text)) {
    throw new HttpError(400, "INVALID_TASK_ID", "taskId is invalid");
  }
  return text;
}

export function addressesEqual(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
