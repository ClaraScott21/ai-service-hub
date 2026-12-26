import dotenv from "dotenv";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { CHAIN_CONFIG } from "../../shared/types";

function findBackendRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "backend", "src"))) return path.join(cwd, "backend");
  if (fs.existsSync(path.join(cwd, "src"))) return cwd;
  try {
    return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  } catch {
    return path.join(cwd, "backend");
  }
}

export const BACKEND_ROOT = findBackendRoot();

dotenv.config({ path: path.resolve(BACKEND_ROOT, ".env") });
// A developer's local test mode must not change what the automated tests check.
if (process.env.NODE_TEST_CONTEXT) delete process.env.MOCK_LLM;

function resolveWritableRoot(preferred: string, tmpName: string): string {
  try {
    fs.mkdirSync(preferred, { recursive: true });
    const probe = path.join(preferred, ".write-probe");
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), tmpName);
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function resolveProcessRoot(preferred: string, tmpName: string): string {
  // Node's test runner executes files in parallel child processes. Isolate on-disk
  // stores so concurrent suites cannot clobber developer-agents.json or tasks.json.
  if (process.env.NODE_TEST_CONTEXT) {
    const isolated = path.join(os.tmpdir(), `${tmpName}-${process.pid}`);
    fs.mkdirSync(isolated, { recursive: true });
    return isolated;
  }
  return resolveWritableRoot(preferred, tmpName);
}

export const GENERATED_ROOT = resolveProcessRoot(
  path.resolve(BACKEND_ROOT, "generated"),
  "agenttrust-generated"
);
export const DATA_ROOT = resolveProcessRoot(path.resolve(BACKEND_ROOT, "data"), "agenttrust-data");
export const SHARED_ABI_PATH = path.resolve(BACKEND_ROOT, "../shared/abi/AgentTrustEscrow.json");

export function getPort(): number {
  return Number(process.env.PORT || 3001);
}

export function getFrontendOrigin(): string | false {
  const configured = process.env.FRONTEND_ORIGIN?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") return false;
  return "http://localhost:5173";
}

export function getPublicBaseUrl(): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") return "";
  return `http://localhost:${getPort()}`;
}

export function getRpcUrl(): string {
  return process.env.ARBITRUM_SEPOLIA_RPC_URL || CHAIN_CONFIG.rpcUrl;
}

export function getEscrowAddressFromEnv(): string {
  const value = process.env.ESCROW_ADDRESS?.trim();
  return value || CHAIN_CONFIG.escrowAddress;
}

export function getClaudeApiKey(): string | undefined {
  const value = process.env.CLAUDE_API_KEY?.trim();
  return value ? value : undefined;
}

export function getGrokApiKey(): string | undefined {
  const value = process.env.GROK_API_KEY?.trim();
  return value ? value : undefined;
}

export function getGeminiApiKey(): string | undefined {
  const value = process.env.GEMINI_API_KEY?.trim();
  return value ? value : undefined;
}

export function getClaudeModel(): string {
  return process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-4-5";
}

export function getGrokModel(): string {
  return process.env.GROK_MODEL?.trim() || "grok-3";
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

export function getLlmProvider(): "claude" | "grok" | "gemini" | null {
  const explicit = process.env.LLM_PROVIDER?.trim().toLowerCase();
  if (explicit === "claude" || explicit === "grok" || explicit === "gemini") {
    return explicit;
  }
  if (getClaudeApiKey()) return "claude";
  if (getGrokApiKey()) return "grok";
  if (getGeminiApiKey()) return "gemini";
  return null;
}

function isLocalUrl(value: string | undefined): boolean {
  if (!value?.trim()) return true;
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(value.trim()).hostname);
  } catch {
    return false;
  }
}

export function isMockLlmRequested(): boolean {
  return process.env.MOCK_LLM?.trim().toLowerCase() === "true";
}

/** Why MOCK_LLM=true is refused here, or null when this is a local computer. */
export function mockLlmBlockedReason(): string | null {
  if (process.env.NODE_ENV === "production") return "NODE_ENV is production";
  const host = ["VERCEL", "RENDER", "RAILWAY_ENVIRONMENT", "FLY_APP_NAME", "DYNO", "K_SERVICE"].find(
    (name) => process.env[name]
  );
  if (host) return `this is a hosted server (${host} is set)`;
  for (const name of ["PUBLIC_BASE_URL", "FRONTEND_ORIGIN", "DATABASE_URL"]) {
    if (!isLocalUrl(process.env[name])) return `${name} is not on localhost`;
  }
  return null;
}

/** Local test mode: labelled TEST AI answers instead of an AI provider. Off by default. */
export function isMockLlmEnabled(): boolean {
  return isMockLlmRequested() && mockLlmBlockedReason() === null;
}

export function getPinataJwt(): string | undefined {
  const value = process.env.PINATA_JWT?.trim();
  return value ? value : undefined;
}

export function getAgentPrivateKey(): `0x${string}` | undefined {
  const value = process.env.AGENT_PRIVATE_KEY?.trim();
  if (!value) return undefined;
  return (value.startsWith("0x") ? value : `0x${value}`) as `0x${string}`;
}

export function getPlanRateLimitMax(): number {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 8;
}

export function getPlanRateLimitGlobalMax(): number {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_GLOBAL_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 30;
}

export function getConfirmFundedRateLimitMax(): number {
  const parsed = Number(process.env.CONFIRM_FUNDED_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 10;
}

export function getPlanRateLimitWindowMs(): number {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_WINDOW_MS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 60_000;
}

export function getPlanRateLimitDailyMax(): number {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_DAILY_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 200;
}

export function getClarifyRateLimitMax(): number {
  const parsed = Number(process.env.CLARIFY_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 6;
}

export function getClarifyRateLimitGlobalMax(): number {
  const parsed = Number(process.env.CLARIFY_RATE_LIMIT_GLOBAL_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 20;
}

export function getClarifyRateLimitDailyMax(): number {
  const parsed = Number(process.env.CLARIFY_RATE_LIMIT_DAILY_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 80;
}

export function getExternalAgentTimeoutMs(): number {
  const parsed = Number(process.env.EXTERNAL_AGENT_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 120_000;
}

export function getAgentRegisterRateLimitMax(): number {
  const parsed = Number(process.env.AGENT_REGISTER_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 10;
}

export function getAgentRegisterRateLimitWindowMs(): number {
  const parsed = Number(process.env.AGENT_REGISTER_RATE_LIMIT_WINDOW_MS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 60_000;
}

export function getMaxDeveloperAgents(): number {
  const parsed = Number(process.env.MAX_DEVELOPER_AGENTS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 50;
}
