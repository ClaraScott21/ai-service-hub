import type { Response } from "express";
import type { ApiError } from "../../shared/types";

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly headers?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
    headers?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.headers = headers;
  }
}

export function sendError(res: Response, error: unknown): void {
  if (error instanceof HttpError) {
    if (error.headers) {
      for (const [name, value] of Object.entries(error.headers)) {
        res.setHeader(name, value);
      }
    }
    const body: ApiError = {
      error: error.message,
      code: error.code,
      details: error.details,
    };
    res.status(error.status).json(body);
    return;
  }

  const message = error instanceof Error ? error.message : "Unexpected server error";
  const body: ApiError = { error: message, code: "INTERNAL_ERROR" };
  res.status(500).json(body);
}

export function asyncHandler(
  handler: (req: import("express").Request, res: Response) => Promise<void>
) {
  return (req: import("express").Request, res: Response) => {
    handler(req, res).catch((error) => sendError(res, error));
  };
}
