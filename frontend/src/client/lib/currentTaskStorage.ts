import { saveTaskAccessToken } from "../../lib/taskAccess";

/** Before this key was per wallet, one task was shared by every wallet in the browser. */
const OLD_KEY = "agenttrust.currentTaskId";

const keyOf = (wallet: string) => `${OLD_KEY}.${wallet.toLowerCase()}`;

export function readCurrentTaskId(wallet: string): string | null {
  try {
    const saved = localStorage.getItem(keyOf(wallet));
    if (saved) return saved;
    // Move a task saved by the old version to the first wallet that connects, only once.
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      localStorage.setItem(keyOf(wallet), old);
      localStorage.removeItem(OLD_KEY);
    }
    return old;
  } catch {
    return null;
  }
}

export function writeCurrentTaskId(wallet: string, taskId: string | null): void {
  try {
    if (taskId) {
      localStorage.setItem(keyOf(wallet), taskId);
      return;
    }
    const previous = localStorage.getItem(keyOf(wallet));
    localStorage.removeItem(keyOf(wallet));
    if (previous) saveTaskAccessToken(previous, null);
  } catch {
    // Storage can be blocked. The ID still works until the page is refreshed.
  }
}
