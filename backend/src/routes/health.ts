import { Router } from "express";
import type { HealthResponse } from "../../../shared/types";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  const body: HealthResponse = {
    ok: true,
    service: "agenttrust-backend",
    network: "arbitrum-sepolia",
    chainId: 421614,
  };
  res.json(body);
});
