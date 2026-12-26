import { createHash, randomBytes, timingSafeEqual } from "crypto";
import type { Request } from "express";
import { HttpError } from "./errors";
import { persistTaskAccessSnapshot } from "./persist";

const tokenHashes = new Map<string, string>();

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashesEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function issueTaskAccessToken(taskId: string): string {
  const token = randomBytes(32).toString("hex");
  tokenHashes.set(taskId, hashToken(token));
  persistTaskAccessSnapshot(Object.fromEntries(tokenHashes.entries()));
  return token;
}

export function replaceTaskAccessHashes(next: Record<string, string>): void {
  tokenHashes.clear();
  for (const [taskId, hash] of Object.entries(next)) {
    tokenHashes.set(taskId, hash);
  }
}

export function resetTaskAccessForTests(): void {
  tokenHashes.clear();
}

export function readTaskAccessToken(req: Request): string {
  const header = req.header("x-task-access-token")?.trim();
  if (header) return header;
  const auth = req.header("authorization")?.trim() || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

export function taskAccessTokenMatches(taskId: string, token: string): boolean {
  const expected = tokenHashes.get(taskId);
  if (!token || !expected) return false;
  return hashesEqual(hashToken(token), expected);
}

export function requireTaskAccess(req: Request, taskId: string): void {
  const token = readTaskAccessToken(req);
  if (!taskAccessTokenMatches(taskId, token)) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
  }
}

export function requirePreviewAccess(taskId: string, token: string): void {
  if (!/^[a-f0-9]{64}$/.test(token) || !taskAccessTokenMatches(taskId, token)) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
  }
}

export function taskAccessSnapshot(): Record<string, string> {
  return Object.fromEntries(tokenHashes.entries());
}
