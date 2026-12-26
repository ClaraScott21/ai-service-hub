import type { IncomingMessage, ServerResponse } from "node:http";
import express from "express";
import { bootstrapApp } from "../src/bootstrap";

type ExpressApp = ReturnType<typeof express>;

let appPromise: Promise<ExpressApp> | null = null;

function getApp(): Promise<ExpressApp> {
  appPromise ??= bootstrapApp().catch((error) => {
    appPromise = null;
    throw error;
  });
  return appPromise;
}

function restoreOriginalUrl(req: IncomingMessage): void {
  const forwarded =
    (typeof req.headers["x-forwarded-uri"] === "string" && req.headers["x-forwarded-uri"]) ||
    (typeof req.headers["x-invoke-path"] === "string" && req.headers["x-invoke-path"]) ||
    "";
  if (forwarded.startsWith("/")) {
    req.url = forwarded;
    return;
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    restoreOriginalUrl(req);
    const app = await getApp();
    app(req, res);
  } catch (error) {
    console.error("AgentTrust API failed to start", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: "The API failed to start",
          code: "STARTUP_FAILED",
          details: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
}

void express;
