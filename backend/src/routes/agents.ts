import { Router } from "express";
import type { ListAgentsResponse } from "../../../shared/types";
import { PRE_REGISTERED_AGENTS } from "../agents/registry";

export const agentsRouter = Router();

agentsRouter.get("/agents", (_req, res) => {
  const body: ListAgentsResponse = { agents: PRE_REGISTERED_AGENTS };
  res.json(body);
});
