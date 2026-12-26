import type { NextFunction, Request, Response } from "express";
import { getAgentRegisterRateLimitMax, getAgentRegisterRateLimitWindowMs } from "../config";
import { HttpError, sendError } from "../errors";

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

export function resetAgentRegisterRateLimitForTests(): void {
  buckets.clear();
}

export function agentRegisterRateLimit(req: Request, res: Response, next: NextFunction): void {
  const max = getAgentRegisterRateLimitMax();
  const windowMs = getAgentRegisterRateLimitWindowMs();
  const now = Date.now();
  const key = clientKey(req);
  let bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;
  if (bucket.count > max) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    sendError(
      res,
      new HttpError(
        429,
        "RATE_LIMITED",
        `Too many agent registration requests. Retry after ${retryAfterSec} seconds.`,
        { retryAfterSec, max, windowMs },
        { "Retry-After": String(retryAfterSec) }
      )
    );
    return;
  }

  next();
}
