import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import { readCurrentTaskId, writeCurrentTaskId } from "../lib/currentTaskStorage";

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

/** Shares the connected wallet's task ID with all pages and keeps it after a page refresh. */
export function CurrentTaskProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount();
  const wallet = address?.toLowerCase();
  // IDs set since the page loaded. Keeps working when storage is blocked.
  const [changed, setChanged] = useState<Record<string, string | null>>({});
  const [confirmedPlan, setConfirmedPlan] = useState<string | null>(null);

  const taskId = !wallet ? null : wallet in changed ? changed[wallet] : readCurrentTaskId(wallet);

  const setTaskId = useCallback(
    (next: string | null) => {
      if (!wallet) return;
      writeCurrentTaskId(wallet, next);
      setChanged((current) => ({ ...current, [wallet]: next }));
    },
    [wallet]
  );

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
