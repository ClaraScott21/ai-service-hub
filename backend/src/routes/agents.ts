import { Router } from "express";
import type { ListAgentsResponse, RegisterAgentResponse } from "../../../shared/types";
import { listAgents, registerDeveloperAgent } from "../agents/registry";
import { asyncHandler } from "../errors";
import { agentRegisterRateLimit } from "../middleware/agentRegisterRateLimit";
import { flushPersistence } from "../persist";

export const agentsRouter = Router();

agentsRouter.get("/agents", (_req, res) => {
  const body: ListAgentsResponse = { agents: listAgents() };
  res.json(body);
});

agentsRouter.post(
  "/agents",
  agentRegisterRateLimit,
  asyncHandler(async (req, res) => {
    const agent = await registerDeveloperAgent(req.body);
    await flushPersistence();
    const body: RegisterAgentResponse = { agent };
    res.status(201).json(body);
  })
);
