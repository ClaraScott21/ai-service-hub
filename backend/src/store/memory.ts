import fs from "fs";
import path from "path";
import type { AgentMessage, TaskRecord } from "../../../shared/types";
import { DATA_ROOT } from "../config";
import { persistTasksSnapshot } from "../persist";

const TASKS_FILE = path.join(DATA_ROOT, "tasks.json");
const MESSAGES_FILE = path.join(DATA_ROOT, "messages.json");

const tasks = new Map<string, TaskRecord>();
const messages = new Map<string, AgentMessage[]>();

export function normalizeOnChainTaskId(onChainTaskId: string): string {
  const trimmed = onChainTaskId.trim();
  try {
    return BigInt(trimmed).toString();
  } catch {
    return trimmed.toLowerCase();
  }
}

function persist(): void {
  try {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
    fs.writeFileSync(TASKS_FILE, JSON.stringify([...tasks.values()], null, 2));
    fs.writeFileSync(
      MESSAGES_FILE,
      JSON.stringify(Object.fromEntries(messages.entries()), null, 2)
    );
  } catch {
    // Keep the in-memory records if the host filesystem cannot persist them.
  }
  persistTasksSnapshot([...tasks.values()], Object.fromEntries(messages.entries()));
}

function load(): void {
  try {
    if (fs.existsSync(TASKS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TASKS_FILE, "utf8")) as TaskRecord[];
      for (const task of parsed) tasks.set(task.id, task);
    }
    if (fs.existsSync(MESSAGES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MESSAGES_FILE, "utf8")) as Record<
        string,
        AgentMessage[]
      >;
      for (const [taskId, list] of Object.entries(parsed)) {
        messages.set(taskId, list);
      }
    }
  } catch {
    // Keep an empty in-memory store if persisted files are unreadable.
  }
}

load();

export const taskStore = {
  get(id: string): TaskRecord | undefined {
    return tasks.get(id);
  },
  set(task: TaskRecord): TaskRecord {
    const next = { ...task, updatedAt: new Date().toISOString() };
    tasks.set(next.id, next);
    persist();
    return next;
  },
  list(): TaskRecord[] {
    return [...tasks.values()];
  },
  findByFundTxHash(txHash: string): TaskRecord | undefined {
    const needle = txHash.toLowerCase();
    return [...tasks.values()].find((task) => task.fundTxHash?.toLowerCase() === needle);
  },
  findByOnChainTaskId(onChainTaskId: string): TaskRecord | undefined {
    const needle = normalizeOnChainTaskId(onChainTaskId);
    return [...tasks.values()].find(
      (task) => task.onChainTaskId && normalizeOnChainTaskId(task.onChainTaskId) === needle
    );
  },
  getMessages(taskId: string): AgentMessage[] {
    return [...(messages.get(taskId) || [])];
  },
  appendMessage(taskId: string, message: AgentMessage): AgentMessage[] {
    const list = messages.get(taskId) || [];
    list.push(message);
    messages.set(taskId, list);
    persist();
    return [...list];
  },
  replaceAll(nextTasks: TaskRecord[], nextMessages: Record<string, AgentMessage[]>): void {
    tasks.clear();
    messages.clear();
    for (const task of nextTasks) tasks.set(task.id, task);
    for (const [taskId, list] of Object.entries(nextMessages)) {
      messages.set(taskId, list);
    }
  },
  resetForTests(): void {
    tasks.clear();
    messages.clear();
  },
};
