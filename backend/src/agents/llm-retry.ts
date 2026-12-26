import { HttpError } from "../errors";
import { llmClient } from "../services/llm";

const RETRYABLE_LLM_CODES = new Set(["LLM_INVALID_OUTPUT", "LLM_INVALID_JSON", "LLM_EMPTY_RESPONSE"]);

export function isRetryableLlmError(error: unknown): boolean {
  return error instanceof HttpError && RETRYABLE_LLM_CODES.has(error.code);
}

export function llmRetryPrompt(user: string, error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `${user}

The previous response failed validation with this exact error:
${message}

Return corrected JSON only. Fix that validation error immediately.
Do not include external URLs, CDNs, Google Fonts, or remote @import rules.
Palette colors must be 3-digit or 6-digit hex values such as #0f172a.`;
}

/** Call the LLM, validate, and retry once with the validation error if the first attempt is unusable. */
export async function completeValidatedJson<T>(
  system: string,
  user: string,
  validate: (raw: unknown) => T
): Promise<T> {
  const attempt = async (prompt: string): Promise<T> => {
    const raw = await llmClient.completeJson(system, prompt);
    return validate(raw);
  };

  try {
    return await attempt(user);
  } catch (error) {
    if (!isRetryableLlmError(error)) throw error;
    return attempt(llmRetryPrompt(user, error));
  }
}
