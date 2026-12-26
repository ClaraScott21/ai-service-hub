import type { TaskRecord } from "@shared/types";
import { isPublicHttpsUrl } from "../../lib/evidence";
import { previewUrlOf } from "../components/StorePreview";

/** Link to the work for Kleros jurors. Empty when other people could not open it. */
export function publicPreviewLink(task: TaskRecord): string {
  const url = previewUrlOf(task);
  return url && isPublicHttpsUrl(url) ? url.href : "";
}
