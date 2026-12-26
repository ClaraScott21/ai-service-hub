const tokenKey = (taskId: string) => `agenttrust.taskToken.${taskId}`;

export function saveTaskAccessToken(taskId: string, token: string | null): void {
  try {
    if (token) localStorage.setItem(tokenKey(taskId), token);
    else localStorage.removeItem(tokenKey(taskId));
  } catch {
    // Storage can be blocked. The in-memory request still works until refresh.
  }
}

export function readTaskAccessToken(taskId: string): string | null {
  try {
    return localStorage.getItem(tokenKey(taskId));
  } catch {
    return null;
  }
}

export function taskAccessHeaders(taskId: string): Record<string, string> {
  const token = readTaskAccessToken(taskId);
  return token ? { "X-Task-Access-Token": token } : {};
}
