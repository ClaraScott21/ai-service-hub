import { Router } from "express";
import type {
  DeleteAgentResponse,
  ListAgentJobsResponse,
  ListAgentsResponse,
  RegisterAgentResponse,
  UpdateAgentResponse,
} from "../../../shared/types";
import { listFundedJobsForAgent, settleJobsForAgent } from "../agents/jobs";
import {
  deleteDeveloperAgent,
  getAgentById,
  getDeveloperAgent,
  getMutableDeveloperAgent,
  listAgents,
  parseRegisterAgentRequest,
  registerDeveloperAgent,
  updateDeveloperAgent,
} from "../agents/registry";
import { asyncHandler, HttpError } from "../errors";
import { agentRegisterRateLimit } from "../middleware/agentRegisterRateLimit";
import { flushPersistence } from "../persist";
import { readAgentAuthPayload, verifyAgentOwnerSignature } from "../services/agentAuth";

export const agentsRouter = Router();

async function requireOwnerView(req: Parameters<typeof readAgentAuthPayload>[0], agentId: string) {
  const agent = getAgentById(agentId);
  if (!agent) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }
  const auth = readAgentAuthPayload(req);
  await verifyAgentOwnerSignature({
    action: "view",
    agentId,
    walletAddress: agent.walletAddress,
    signature: auth.signature,
    timestamp: auth.timestamp,
  });
  return agent;
}

agentsRouter.get("/agents", (_req, res) => {
  const body: ListAgentsResponse = { agents: listAgents() };
  res.json(body);
});

agentsRouter.post(
  "/agents",
  agentRegisterRateLimit,
  asyncHandler(async (req, res) => {
    const request = await parseRegisterAgentRequest(req.body);
    const auth = readAgentAuthPayload(req);
    await verifyAgentOwnerSignature({
      action: "register",
      agentId: request.walletAddress,
      walletAddress: request.walletAddress,
      signature: auth.signature,
      timestamp: auth.timestamp,
    });
    const agent = await registerDeveloperAgent(req.body);
    await flushPersistence();
    const body: RegisterAgentResponse = { agent };
    res.status(201).json(body);
  })
);

agentsRouter.get(
  "/agents/:id",
  asyncHandler(async (req, res) => {
    const agent = await requireOwnerView(req, req.params.id);
    const developer = getDeveloperAgent(agent.id);
    res.json({
      agent: developer ? { ...agent, endpointUrl: developer.endpointUrl } : agent,
    });
  })
);

agentsRouter.get(
  "/agents/:id/jobs",
  asyncHandler(async (req, res) => {
    await requireOwnerView(req, req.params.id);
    await settleJobsForAgent(req.params.id);
    const body: ListAgentJobsResponse = { jobs: listFundedJobsForAgent(req.params.id) };
    res.json(body);
  })
);

agentsRouter.patch(
  "/agents/:id",
  asyncHandler(async (req, res) => {
    const agentId = req.params.id;
    if (!getAgentById(agentId)) {
      throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
    }
    const current = getMutableDeveloperAgent(agentId);
    const auth = readAgentAuthPayload(req);
    await verifyAgentOwnerSignature({
      action: "update",
      agentId,
      walletAddress: current.profile.walletAddress,
      signature: auth.signature,
      timestamp: auth.timestamp,
    });
    const agent = await updateDeveloperAgent(agentId, req.body);
    await flushPersistence();
    const body: UpdateAgentResponse = { agent };
    res.json(body);
  })
);

agentsRouter.delete(
  "/agents/:id",
  asyncHandler(async (req, res) => {
    const agentId = req.params.id;
    if (!getAgentById(agentId)) {
      throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
    }
    const current = getMutableDeveloperAgent(agentId);
    const auth = readAgentAuthPayload(req);
    await verifyAgentOwnerSignature({
      action: "delete",
      agentId,
      walletAddress: current.profile.walletAddress,
      signature: auth.signature,
      timestamp: auth.timestamp,
    });
    deleteDeveloperAgent(agentId);
    await flushPersistence();
    const body: DeleteAgentResponse = { deleted: true, id: agentId };
    res.json(body);
  })
);
