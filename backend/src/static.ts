import fs from "fs";
import path from "path";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { BACKEND_ROOT } from "./config";

export const FRONTEND_DIST = path.resolve(BACKEND_ROOT, "../frontend/dist");
export const PUBLIC_DIST = path.resolve(BACKEND_ROOT, "../public");

function isReservedPath(urlPath: string): boolean {
  return (
    urlPath === "/api" ||
    urlPath.startsWith("/api/") ||
    urlPath === "/preview" ||
    urlPath.startsWith("/preview/")
  );
}

function looksLikeFile(urlPath: string): boolean {
  const base = urlPath.split("/").pop() || "";
  return base.includes(".");
}

/** Serve the Vite production build when `frontend/dist` exists. Local `npm run dev` is unchanged. */
function resolveStaticDir(preferred = FRONTEND_DIST): string | null {
  for (const distDir of [preferred, PUBLIC_DIST]) {
    if (fs.existsSync(path.join(distDir, "index.html"))) return distDir;
  }
  return null;
}

export function attachFrontendStatic(app: Express, distDir = FRONTEND_DIST): void {
  const resolved = resolveStaticDir(distDir);
  if (!resolved) {
    return;
  }
  distDir = resolved;
  const indexHtml = path.join(distDir, "index.html");

  app.use(express.static(distDir, { index: false, fallthrough: true }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    if (isReservedPath(req.path) || looksLikeFile(req.path)) {
      next();
      return;
    }
    res.sendFile(indexHtml);
  });
}
