import {
  TaskStatus,
  type AgentJobSummary,
} from "../../../shared/types";
import { HttpError } from "../errors";
import { flushPersistence } from "../persist";
import { settleDelivery } from "../services/delivery";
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

/** Late jobs are refunded before their status is shown. */
export async function settleJobsForAgent(agentId: string): Promise<void> {
  const jobs = taskStore
    .list()
    .filter((task) => task.deliveryDeadline && task.selectedAgents.includes(agentId));
  // One by one, because all refunds use the same agent wallet.
  for (const task of jobs) await settleDelivery(task.id);
  await flushPersistence();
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
