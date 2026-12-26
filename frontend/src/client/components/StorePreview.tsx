import { useQuery } from "@tanstack/react-query";
import type { TaskRecord } from "@shared/types";
import { API_BASE } from "../../api/client";
import { ErrorMessage } from "../../components/ErrorMessage";
import { readTaskAccessToken } from "../../lib/taskAccess";

function previewDeliverableOf(task: TaskRecord) {
  const verified = task.deliverables.filter((item) => item.verified && item.previewUrl);
  return verified.find((item) => item.type === "website") ?? verified[0] ?? null;
}

/** The preview link with its access token. Anyone who has this link can open the task. */
export function previewUrlOf(task: TaskRecord): URL | null {
  const deliverable = previewDeliverableOf(task);
  const token = readTaskAccessToken(task.id);
  if (!deliverable?.previewUrl || !token) return null;
  try {
    const url = new URL(deliverable.previewUrl, API_BASE || window.location.origin);
    if (!/^https?:$/.test(url.protocol)) return null;
    const marker = `/preview/${task.id}`;
    const index = url.pathname.indexOf(marker);
    if (index < 0) return null;
    const rest = url.pathname.slice(index + marker.length).replace(/^\/+/, "");
    url.pathname = `${url.pathname.slice(0, index)}${marker}/${token}/${rest}`;
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    url.search = "";
    return url;
  } catch {
    return null;
  }
}

/** Shows the delivered work only if the backend verified it and the preview really loads. */
export function StorePreview({ task }: { task: TaskRecord }) {
  const url = previewUrlOf(task);
  const href = url?.href;
  const check = useQuery({
    queryKey: ["preview", href],
    enabled: !!href,
    retry: 1,
    queryFn: async () => {
      const response = await fetch(href!);
      if (!response.ok) throw new Error(`The preview returned an error (${response.status}).`);
      return true;
    },
  });

  if (!url) {
    return (
      <p className="rounded border border-dashed border-slate-700 p-6 text-sm text-slate-400">
        No verified deliverable to preview yet.
      </p>
    );
  }
  if (check.isPending) return <p className="text-sm text-slate-400">Loading the deliverable…</p>;
  if (check.error) {
    return <ErrorMessage>{`Could not load the preview. ${check.error.message}`}</ErrorMessage>;
  }

  // On the same web address, allow-same-origin would let the delivered code reach this
  // app and the wallet. Without it an interactive site cannot load its data file or save a cart.
  const isSameOrigin = url.origin === window.location.origin;
  return (
    <div className="space-y-2">
      <iframe
        title="Delivered work"
        src={url.href}
        sandbox={`allow-scripts allow-forms${isSameOrigin ? "" : " allow-same-origin"}`}
        className="h-[600px] w-full rounded border border-slate-700 bg-white"
      />
      <p className="text-sm text-slate-400">
        <a
          className="text-cyan-400 underline"
          href={url.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open the work in a new tab
        </a>
        {isSameOrigin ? " to review it fully. Some parts do not load in this small view." : ""}
      </p>
    </div>
  );
}
