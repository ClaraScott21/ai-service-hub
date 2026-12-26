import type { AgentMessage } from "../../../shared/types";
import { writeTaskFile } from "../paths";
import { labelTestAi } from "../services/test-ai-label";
import { taskStore } from "../store/memory";

export function recordMessage(input: AgentMessage): AgentMessage {
  const message = input.summary ? { ...input, summary: labelTestAi(input.summary) } : input;
  taskStore.appendMessage(message.taskId, message);
  const log = taskStore.getMessages(message.taskId);
  writeTaskFile(message.taskId, "messages.json", JSON.stringify(log, null, 2));
  return message;
}

export function errorSummary(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  const text = String(error).trim();
  return text || "Agent failed with an empty error message";
}

export function recordAgentFailure(
  taskId: string,
  fromAgent: string,
  toAgent: string,
  error: unknown
): void {
  recordMessage({
    taskId,
    fromAgent,
    toAgent,
    action: "deliverable_ready",
    status: "failed",
    summary: errorSummary(error),
  });
}
