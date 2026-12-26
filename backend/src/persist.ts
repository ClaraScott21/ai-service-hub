import fs from "fs";
import path from "path";
import type { AgentMessage, AgentProfile, TaskRecord } from "../../shared/types";
import { GENERATED_ROOT } from "./config";
import { isDatabaseEnabled, sql } from "./db";

export interface PersistedDeveloperAgent {
  profile: Omit<AgentProfile, "reputation" | "status">;
  endpointUrl: string;
  webhookVerified?: boolean;
}

let pending: Promise<void> = Promise.resolve();

function enqueue(work: () => Promise<void>): void {
  if (!isDatabaseEnabled()) return;
  pending = pending.then(work).catch((error) => {
    console.error("Failed to persist AgentTrust data", error instanceof Error ? error.message : error);
  });
}

export function persistTasksSnapshot(
  tasks: TaskRecord[],
  messages: Record<string, AgentMessage[]>,
): void {
  enqueue(async () => {
    for (const task of tasks) {
      await sql(
        `insert into tasks (id, record, updated_at)
         values ($1, $2::jsonb, now())
         on conflict (id) do update set record = excluded.record, updated_at = now()`,
        [task.id, JSON.stringify(task)],
      );
      await sql(
        `insert into task_messages (task_id, messages)
         values ($1, $2::jsonb)
         on conflict (task_id) do update set messages = excluded.messages`,
        [task.id, JSON.stringify(messages[task.id] || [])],
      );
    }
  });
}

export function persistTaskAccessSnapshot(hashes: Record<string, string>): void {
  enqueue(async () => {
    for (const [taskId, tokenHash] of Object.entries(hashes)) {
      await sql(
        `insert into task_access (task_id, token_hash)
         values ($1, $2)
         on conflict (task_id) do update set token_hash = excluded.token_hash`,
        [taskId, tokenHash],
      );
    }
  });
}

export function persistReputationSnapshot(scores: Record<string, number>): void {
  enqueue(async () => {
    for (const [agentId, score] of Object.entries(scores)) {
      await sql(
        `insert into reputation (agent_id, score)
         values ($1, $2)
         on conflict (agent_id) do update set score = excluded.score`,
        [agentId, score],
      );
    }
  });
}

export function persistDeveloperAgentsSnapshot(agents: PersistedDeveloperAgent[]): void {
  enqueue(async () => {
    const ids = agents.map((agent) => agent.profile.id);
    if (ids.length === 0) {
      await sql("delete from developer_agents");
      return;
    }
    for (const agent of agents) {
      await sql(
        `insert into developer_agents (id, record, updated_at)
         values ($1, $2::jsonb, now())
         on conflict (id) do update set record = excluded.record, updated_at = now()`,
        [agent.profile.id, JSON.stringify(agent)],
      );
    }
    await sql("delete from developer_agents where not (id = any($1::text[]))", [ids]);
  });
}

export function deleteDeveloperAgentRecord(id: string): void {
  enqueue(async () => {
    await sql("delete from developer_agents where id = $1", [id]);
  });
}

export function persistDeliverableFile(taskId: string, relativePath: string, contents: string | Buffer): void {
  enqueue(async () => {
    const buffer = Buffer.isBuffer(contents) ? contents : Buffer.from(contents);
    await sql(
      `insert into deliverable_files (task_id, path, content)
       values ($1, $2, $3)
       on conflict (task_id, path) do update set content = excluded.content`,
      [taskId, relativePath.replace(/\\/g, "/"), buffer],
    );
  });
}

export async function flushPersistence(): Promise<void> {
  await pending;
}

export interface DatabaseSnapshot {
  tasks: TaskRecord[];
  messages: Record<string, AgentMessage[]>;
  scores: Record<string, number>;
  files: Array<{ taskId: string; path: string; content: Buffer }>;
  accessHashes: Record<string, string>;
  developerAgents: PersistedDeveloperAgent[];
}

export async function loadDatabaseSnapshot(): Promise<DatabaseSnapshot | null> {
  if (!isDatabaseEnabled()) return null;

  const tasks = await sql<{ record: TaskRecord }>("select record from tasks");
  const messages = await sql<{ task_id: string; messages: AgentMessage[] }>(
    "select task_id, messages from task_messages",
  );
  const scores = await sql<{ agent_id: string; score: number }>("select agent_id, score from reputation");
  const files = await sql<{ task_id: string; path: string; content: Buffer | Uint8Array }>(
    "select task_id, path, content from deliverable_files",
  );
  let access: Array<{ task_id: string; token_hash: string }> = [];
  try {
    access = await sql<{ task_id: string; token_hash: string }>(
      "select task_id, token_hash from task_access",
    );
  } catch {
    access = [];
  }
  let developerAgents: Array<{ record: PersistedDeveloperAgent }> = [];
  try {
    developerAgents = await sql<{ record: PersistedDeveloperAgent }>(
      "select record from developer_agents",
    );
  } catch {
    developerAgents = [];
  }

  return {
    tasks: tasks.map((row) => row.record),
    messages: Object.fromEntries(messages.map((row) => [row.task_id, row.messages])),
    scores: Object.fromEntries(scores.map((row) => [row.agent_id, row.score])),
    files: files.map((row) => ({
      taskId: row.task_id,
      path: row.path,
      content: Buffer.isBuffer(row.content) ? row.content : Buffer.from(row.content),
    })),
    accessHashes: Object.fromEntries(access.map((row) => [row.task_id, row.token_hash])),
    developerAgents: developerAgents
      .map((row) => row.record)
      .filter((record) => record?.profile?.id && typeof record.endpointUrl === "string"),
  };
}

export function restoreGeneratedFiles(files: DatabaseSnapshot["files"]): void {
  for (const file of files) {
    const destination = path.join(GENERATED_ROOT, file.taskId, file.path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, file.content);
  }
}

export async function restoreDeliverableFile(taskId: string, relativePath: string): Promise<string | null> {
  if (!isDatabaseEnabled()) return null;
  const rows = await sql<{ content: Buffer | Uint8Array }>(
    "select content from deliverable_files where task_id = $1 and path = $2",
    [taskId, relativePath.replace(/\\/g, "/")],
  );
  const row = rows[0];
  if (!row) return null;
  const destination = path.join(GENERATED_ROOT, taskId, relativePath);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const content = Buffer.isBuffer(row.content) ? row.content : Buffer.from(row.content);
  fs.writeFileSync(destination, content);
  return destination;
}

export async function restoreTaskDeliverableFiles(taskId: string): Promise<void> {
  if (!isDatabaseEnabled()) return;
  const rows = await sql<{ path: string; content: Buffer | Uint8Array }>(
    "select path, content from deliverable_files where task_id = $1",
    [taskId],
  );
  for (const row of rows) {
    const destination = path.join(GENERATED_ROOT, taskId, row.path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    const content = Buffer.isBuffer(row.content) ? row.content : Buffer.from(row.content);
    fs.writeFileSync(destination, content);
  }
}
