import { Router } from "express";
import type { ListAgentsResponse } from "../../../shared/types";
import { listAgents, registerDeveloperAgent } from "../agents/registry";
import { asyncHandler } from "../errors";
import { flushPersistence } from "../persist";

export const agentsRouter = Router();

agentsRouter.get("/agents", (_req, res) => {
  const body: ListAgentsResponse = { agents: listAgents() };
  res.json(body);
});

agentsRouter.post(
  "/agents",
  asyncHandler(async (req, res) => {
    const agent = await registerDeveloperAgent(req.body);
    await flushPersistence();
    res.status(201).json({ agent });
  })
);
