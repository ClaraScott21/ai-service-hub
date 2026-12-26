import {
  TaskStatus,
  type AgentJobSummary,
} from "../../../shared/types";
import { HttpError } from "../errors";
import { taskStore } from "../store/memory";
import { getAgentById } from "./registry";

const UNFUNDED_STATUSES = new Set<TaskStatus>([
  TaskStatus.Draft,
  TaskStatus.Planned,
  TaskStatus.AwaitingFunding,
]);

function agentPriceInTask(
  agentId: string,
  subtasks: { assignedAgent: string; priceUsdc: string }[]
): string | undefined {
  const assigned = subtasks.filter((subtask) => subtask.assignedAgent === agentId);
  if (assigned.length === 0) return undefined;
  return assigned.reduce((sum, subtask) => sum + BigInt(subtask.priceUsdc), 0n).toString();
}

export function listFundedJobsForAgent(agentId: string): AgentJobSummary[] {
  const agent = getAgentById(agentId);
  if (!agent) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }

  const jobs: AgentJobSummary[] = [];
  for (const task of taskStore.list()) {
    if (!task.onChainTaskId) continue;
    if (UNFUNDED_STATUSES.has(task.status)) continue;

    const assignedPrice = agentPriceInTask(agentId, task.subtasks);
    const selected = task.selectedAgents.includes(agentId);
    if (assignedPrice === undefined && !selected) continue;

    jobs.push({
      taskId: task.id,
      onChainTaskId: task.onChainTaskId,
      priceUsdc: assignedPrice ?? agent.priceUsdc,
      status: task.status,
      createdAt: task.createdAt,
    });
  }

  jobs.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return jobs;
}
