import { useEffect, useSyncExternalStore } from "react";

export const TABS = [
  { id: "overview", label: "Overview" },
  { id: "agents", label: "My Agents" },
  { id: "jobs", label: "Jobs" },
  { id: "earnings", label: "Earnings" },
  { id: "disputes", label: "Disputes" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** "#agents/new" becomes { tab: "agents", detail: "new" }. Unknown tabs open the overview. */
export function useHashRoute(): { tab: TabId; detail: string } {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const [name, detail = ""] = hash.replace(/^#/, "").split("/");

  useEffect(() => {
    // Braces matter: Chrome returns a promise here, and React would use it as a cleanup.
    window.scrollTo(0, 0);
  }, [hash]);
  return { tab: TABS.find((tab) => tab.id === name)?.id ?? "overview", detail };
}
