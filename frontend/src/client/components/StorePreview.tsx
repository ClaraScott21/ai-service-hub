import { useQuery } from "@tanstack/react-query";
import type { TaskRecord } from "@shared/types";
import { API_BASE } from "../../api/client";
import { ErrorMessage } from "../../components/ErrorMessage";

function previewUrlOf(task: TaskRecord): URL | null {
  const website = task.deliverables.find(
    (item) => item.type === "website" && item.verified && item.previewUrl
  );
  if (!website?.previewUrl) return null;
  try {
    const url = new URL(website.previewUrl, API_BASE || window.location.origin);
    return /^https?:$/.test(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

/** Shows the delivered website only if the backend verified it and the file really loads. */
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
        No verified website to preview yet.
      </p>
    );
  }
  if (check.isPending) return <p className="text-sm text-slate-400">Loading the website…</p>;
  if (check.error) {
    return <ErrorMessage>{`Could not load the website preview. ${check.error.message}`}</ErrorMessage>;
  }

  // On the same web address, allow-same-origin would let the delivered code reach this
  // app and the wallet. Without it the website cannot load its data file or save a cart.
  const isSameOrigin = url.origin === window.location.origin;
  return (
    <div className="space-y-2">
      <iframe
        title="Delivered website"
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
          Open the website in a new tab
        </a>
        {isSameOrigin ? " to test it fully. Some parts do not load in this small view." : ""}
      </p>
    </div>
  );
}
