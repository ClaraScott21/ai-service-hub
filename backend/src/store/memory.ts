import type { TaskRecord } from "../../../shared/types";

/** In-memory store for the hackathon MVP. Replace with MongoDB if needed. */
const tasks = new Map<string, TaskRecord>();

export const taskStore = {
  get(id: string): TaskRecord | undefined {
    return tasks.get(id);
  },
  set(task: TaskRecord): TaskRecord {
    tasks.set(task.id, task);
    return task;
  },
  list(): TaskRecord[] {
    return [...tasks.values()];
  },
};
