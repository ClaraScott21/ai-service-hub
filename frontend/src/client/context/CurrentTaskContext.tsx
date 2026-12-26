import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { saveTaskAccessToken } from "../../lib/taskAccess";

const STORAGE_KEY = "agenttrust.currentTaskId";

interface CurrentTask {
  /** Backend task ID, or null when no task has been planned yet. */
  taskId: string | null;
  /** Only pass an ID that the backend returned. */
  setTaskId: (taskId: string | null) => void;
  /** Use usePlanConfirmation instead. It checks that this is the same plan. */
  confirmedPlan: string | null;
  setConfirmedPlan: (plan: string | null) => void;
}

const CurrentTaskContext = createContext<CurrentTask | null>(null);

function readStoredTaskId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Shares one task ID with all four pages and keeps it after a page refresh. */
export function CurrentTaskProvider({ children }: { children: ReactNode }) {
  const [taskId, setTaskIdState] = useState(readStoredTaskId);
  const [confirmedPlan, setConfirmedPlan] = useState<string | null>(null);

  const setTaskId = useCallback((next: string | null) => {
    setTaskIdState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, next);
      else {
        const previous = localStorage.getItem(STORAGE_KEY);
        localStorage.removeItem(STORAGE_KEY);
        if (previous) saveTaskAccessToken(previous, null);
      }
    } catch {
      // Storage can be blocked. The ID still works until the page is refreshed.
    }
  }, []);

  const value = useMemo(
    () => ({ taskId, setTaskId, confirmedPlan, setConfirmedPlan }),
    [taskId, setTaskId, confirmedPlan]
  );
  return <CurrentTaskContext.Provider value={value}>{children}</CurrentTaskContext.Provider>;
}

export function useCurrentTask(): CurrentTask {
  const value = useContext(CurrentTaskContext);
  if (!value) throw new Error("useCurrentTask must be used inside CurrentTaskProvider");
  return value;
}
