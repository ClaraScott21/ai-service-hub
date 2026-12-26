import type { TaskRecord } from "@shared/types";
import { isPublicHttpsUrl, type EvidenceInput } from "../../lib/evidence";
import { previewUrlOf } from "../components/StorePreview";

/** Text and link for Kleros jurors. The link is empty when other people could not open it. */
export function taskEvidence(task: TaskRecord): Pick<EvidenceInput, "description" | "fileURI"> {
  const url = previewUrlOf(task);
  return {
    description: [
      `Client's request:\n${task.description.trim()}`,
      `Confirmed acceptance criteria:\n${task.acceptanceCriteria.trim()}`,
      `Task status: ${task.status.replace(/_/g, " ")}`,
    ].join("\n\n"),
    fileURI: url && isPublicHttpsUrl(url) ? url.href : "",
  };
}
