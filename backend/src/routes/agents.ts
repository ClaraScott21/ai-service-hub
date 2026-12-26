import { Router } from "express";
import type { ListAgentsResponse } from "../../../shared/types";
import { listAgents } from "../agents/registry";

export const agentsRouter = Router();

agentsRouter.get("/agents", (_req, res) => {
  const body: ListAgentsResponse = { agents: listAgents() };
  res.json(body);
});
