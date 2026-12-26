import type { TaskStatus } from "@shared/types";
import { Badge } from "../../components/ui";
import { TASK_STATUS } from "../lib/taskStatus";

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const known = TASK_STATUS[status];
  return <Badge tone={known?.tone ?? "neutral"}>{known?.text ?? status.replace(/_/g, " ")}</Badge>;
}
