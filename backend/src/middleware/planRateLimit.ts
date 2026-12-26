import type { NextFunction, Request, Response } from "express";
import {
  getClarifyRateLimitDailyMax,
  getClarifyRateLimitGlobalMax,
  getClarifyRateLimitMax,
  getConfirmFundedRateLimitMax,
  getPlanRateLimitDailyMax,
  getPlanRateLimitGlobalMax,
  getPlanRateLimitMax,
  getPlanRateLimitWindowMs,
} from "../config";
import { HttpError, sendError } from "../errors";

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function hit(key: string, max: number, windowMs: number, now: number): { limited: boolean; retryAfterSec: number } {
  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > max) {
    return { limited: true, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { limited: false, retryAfterSec: 0 };
}

function reject(res: Response, retryAfterSec: number, max: number, windowMs: number, message: string): void {
  sendError(
    res,
    new HttpError(
      429,
      "RATE_LIMITED",
      `${message} Retry after ${retryAfterSec} seconds.`,
      { retryAfterSec, max, windowMs },
      { "Retry-After": String(retryAfterSec) }
    )
  );
}

export function resetPlanRateLimitForTests(): void {
  buckets.clear();
}

export function clarifyRateLimit(req: Request, res: Response, next: NextFunction): void {
  const windowMs = getPlanRateLimitWindowMs();
  const now = Date.now();
  const perIp = hit(`clarify:${clientKey(req)}`, getClarifyRateLimitMax(), windowMs, now);
  if (perIp.limited) {
    reject(res, perIp.retryAfterSec, getClarifyRateLimitMax(), windowMs, "Too many clarify requests.");
    return;
  }
  const global = hit("clarify:global", getClarifyRateLimitGlobalMax(), windowMs, now);
  if (global.limited) {
    reject(res, global.retryAfterSec, getClarifyRateLimitGlobalMax(), windowMs, "Too many clarify requests.");
    return;
  }
  const dailyWindowMs = 24 * 60 * 60 * 1000;
  const daily = hit("clarify:daily", getClarifyRateLimitDailyMax(), dailyWindowMs, now);
  if (daily.limited) {
    reject(res, daily.retryAfterSec, getClarifyRateLimitDailyMax(), dailyWindowMs, "Too many clarify requests today.");
    return;
  }
  next();
}

export function planRateLimit(req: Request, res: Response, next: NextFunction): void {
  const windowMs = getPlanRateLimitWindowMs();
  const now = Date.now();
  const perIp = hit(`plan:${clientKey(req)}`, getPlanRateLimitMax(), windowMs, now);
  if (perIp.limited) {
    reject(res, perIp.retryAfterSec, getPlanRateLimitMax(), windowMs, "Too many plan requests.");
    return;
  }
  const global = hit("plan:global", getPlanRateLimitGlobalMax(), windowMs, now);
  if (global.limited) {
    reject(res, global.retryAfterSec, getPlanRateLimitGlobalMax(), windowMs, "Too many plan requests.");
    return;
  }
  const dailyWindowMs = 24 * 60 * 60 * 1000;
  const daily = hit("plan:daily", getPlanRateLimitDailyMax(), dailyWindowMs, now);
  if (daily.limited) {
    reject(res, daily.retryAfterSec, getPlanRateLimitDailyMax(), dailyWindowMs, "Too many plan requests today.");
    return;
  }
  next();
}

export function confirmFundedRateLimit(req: Request, res: Response, next: NextFunction): void {
  const windowMs = getPlanRateLimitWindowMs();
  const max = getConfirmFundedRateLimitMax();
  const result = hit(`confirm:${clientKey(req)}`, max, windowMs, nowMs());
  if (result.limited) {
    reject(res, result.retryAfterSec, max, windowMs, "Too many funding checks.");
    return;
  }
  next();
}

function nowMs(): number {
  return Date.now();
}
