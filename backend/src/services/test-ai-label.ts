import { isMockLlmEnabled } from "../config";

export const TEST_AI_LABEL = "TEST AI";

/** Marks text about agent work while the local test mode is on. Otherwise returns it unchanged. */
export function labelTestAi(text: string): string {
  if (!isMockLlmEnabled() || text.startsWith(TEST_AI_LABEL)) return text;
  return `${TEST_AI_LABEL}: ${text}`;
}
