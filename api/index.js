var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// serverless/handler.ts
var handler_exports = {};
__export(handler_exports, {
  default: () => handler
});
module.exports = __toCommonJS(handler_exports);
var import_express8 = __toESM(require("express"), 1);

// backend/src/agents/registry.ts
var import_crypto = require("crypto");
var import_fs5 = __toESM(require("fs"));
var import_path5 = __toESM(require("path"));
var import_viem = require("viem");

// shared/types.ts
var CHAIN_CONFIG = {
  chainId: 421614,
  chainName: "Arbitrum Sepolia",
  rpcUrl: "https://sepolia-rollup.arbitrum.io/rpc",
  explorerUrl: "https://sepolia.arbiscan.io",
  klerosCourtUrl: "https://v2-testnet.kleros.builders",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  usdcAddress: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d",
  usdcDecimals: 6,
  usdcSymbol: "USDC",
  kleros: {
    klerosCore: "0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479",
    disputeResolver: "0xed31bEE8b1F7cE89E93033C0d3B2ccF4cEb27652",
    evidenceModule: "0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397",
    courtId: 8,
    courtName: "Agentic Commerce Court",
    minJurors: 3,
    disputeKitId: 1,
    rulingOptions: 2
  },
  demoWallets: {
    client: "0xefef200D2b22968fa219B21Ae032713F4799eBD5",
    agent: "0x6c6e5D82892b46382D24bca272da895Acd59dd76"
  },
  escrowAddress: "0x94cA73ac89Dd505691e2CC50E221b8f5762d3601"
};
var AGENT_AUTH_MAX_AGE_MS = 5 * 60 * 1e3;
var AGENT_AUTH_CLOCK_SKEW_MS = 60 * 1e3;
function buildAgentAuthMessage(action, agentId, timestamp) {
  return [
    "AgentTrust developer agent authorization",
    `Action: ${action}`,
    `Agent ID: ${agentId}`,
    `Timestamp: ${timestamp}`
  ].join("\n");
}
function buildClientPlanMessage(clientWallet, timestamp) {
  return [
    "AgentTrust client task authorization",
    "Action: plan",
    `Wallet: ${clientWallet}`,
    `Timestamp: ${timestamp}`
  ].join("\n");
}
var PRE_REGISTERED_AGENT_IDS = [
  "frontend_agent",
  "design_agent",
  "backend_agent",
  "testing_agent"
];

// backend/src/config.ts
var import_dotenv = __toESM(require("dotenv"));
var import_fs = __toESM(require("fs"));
var import_os = __toESM(require("os"));
var import_path = __toESM(require("path"));
var import_url = require("url");
var import_meta = {};
function findBackendRoot() {
  const cwd = process.cwd();
  if (import_fs.default.existsSync(import_path.default.join(cwd, "backend", "src"))) return import_path.default.join(cwd, "backend");
  if (import_fs.default.existsSync(import_path.default.join(cwd, "src"))) return cwd;
  try {
    return import_path.default.resolve(import_path.default.dirname((0, import_url.fileURLToPath)(import_meta.url)), "..");
  } catch {
    return import_path.default.join(cwd, "backend");
  }
}
var BACKEND_ROOT = findBackendRoot();
import_dotenv.default.config({ path: import_path.default.resolve(BACKEND_ROOT, ".env") });
if (process.env.NODE_TEST_CONTEXT) delete process.env.MOCK_LLM;
function resolveWritableRoot(preferred, tmpName) {
  try {
    import_fs.default.mkdirSync(preferred, { recursive: true });
    const probe = import_path.default.join(preferred, ".write-probe");
    import_fs.default.writeFileSync(probe, "ok");
    import_fs.default.unlinkSync(probe);
    return preferred;
  } catch {
    const fallback = import_path.default.join(import_os.default.tmpdir(), tmpName);
    import_fs.default.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}
function resolveProcessRoot(preferred, tmpName) {
  if (process.env.NODE_TEST_CONTEXT) {
    const isolated = import_path.default.join(import_os.default.tmpdir(), `${tmpName}-${process.pid}`);
    import_fs.default.mkdirSync(isolated, { recursive: true });
    return isolated;
  }
  return resolveWritableRoot(preferred, tmpName);
}
var GENERATED_ROOT = resolveProcessRoot(
  import_path.default.resolve(BACKEND_ROOT, "generated"),
  "agenttrust-generated"
);
var DATA_ROOT = resolveProcessRoot(import_path.default.resolve(BACKEND_ROOT, "data"), "agenttrust-data");
var SHARED_ABI_PATH = import_path.default.resolve(BACKEND_ROOT, "../shared/abi/AgentTrustEscrow.json");
function getPort() {
  return Number(process.env.PORT || 3001);
}
function getFrontendOrigin() {
  const configured = process.env.FRONTEND_ORIGIN?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") return false;
  return "http://localhost:5173";
}
function getPublicBaseUrl() {
  const configured = process.env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") return "";
  return `http://localhost:${getPort()}`;
}
function getRpcUrl() {
  return process.env.ARBITRUM_SEPOLIA_RPC_URL || CHAIN_CONFIG.rpcUrl;
}
function getEscrowAddressFromEnv() {
  const value = process.env.ESCROW_ADDRESS?.trim();
  return value || CHAIN_CONFIG.escrowAddress;
}
function getClaudeApiKey() {
  const value = process.env.CLAUDE_API_KEY?.trim();
  return value ? value : void 0;
}
function getGrokApiKey() {
  const value = process.env.GROK_API_KEY?.trim();
  return value ? value : void 0;
}
function getGeminiApiKey() {
  const value = process.env.GEMINI_API_KEY?.trim();
  return value ? value : void 0;
}
function getClaudeModel() {
  return process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-4-5";
}
function getGrokModel() {
  return process.env.GROK_MODEL?.trim() || "grok-3";
}
function getGeminiModel() {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}
function getLlmProvider() {
  const explicit = process.env.LLM_PROVIDER?.trim().toLowerCase();
  if (explicit === "claude" || explicit === "grok" || explicit === "gemini") {
    return explicit;
  }
  if (getClaudeApiKey()) return "claude";
  if (getGrokApiKey()) return "grok";
  if (getGeminiApiKey()) return "gemini";
  return null;
}
function isLocalUrl(value) {
  if (!value?.trim()) return true;
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(value.trim()).hostname);
  } catch {
    return false;
  }
}
function isMockLlmRequested() {
  return process.env.MOCK_LLM?.trim().toLowerCase() === "true";
}
function mockLlmBlockedReason() {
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
function isMockLlmEnabled() {
  return isMockLlmRequested() && mockLlmBlockedReason() === null;
}
function getPinataJwt() {
  const value = process.env.PINATA_JWT?.trim();
  return value ? value : void 0;
}
function getAgentPrivateKey() {
  const value = process.env.AGENT_PRIVATE_KEY?.trim();
  if (!value) return void 0;
  return value.startsWith("0x") ? value : `0x${value}`;
}
function getPlanRateLimitMax() {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 8;
}
function getPlanRateLimitGlobalMax() {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_GLOBAL_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 30;
}
function getConfirmFundedRateLimitMax() {
  const parsed = Number(process.env.CONFIRM_FUNDED_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 10;
}
function getPlanRateLimitWindowMs() {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_WINDOW_MS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 6e4;
}
function getPlanRateLimitDailyMax() {
  const parsed = Number(process.env.PLAN_RATE_LIMIT_DAILY_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 200;
}
function getClarifyRateLimitMax() {
  const parsed = Number(process.env.CLARIFY_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 6;
}
function getClarifyRateLimitGlobalMax() {
  const parsed = Number(process.env.CLARIFY_RATE_LIMIT_GLOBAL_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 20;
}
function getClarifyRateLimitDailyMax() {
  const parsed = Number(process.env.CLARIFY_RATE_LIMIT_DAILY_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 80;
}
function getExternalAgentTimeoutMs() {
  const parsed = Number(process.env.EXTERNAL_AGENT_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 12e4;
}
function getAgentRegisterRateLimitMax() {
  const parsed = Number(process.env.AGENT_REGISTER_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 10;
}
function getAgentRegisterRateLimitWindowMs() {
  const parsed = Number(process.env.AGENT_REGISTER_RATE_LIMIT_WINDOW_MS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 6e4;
}
function getMaxDeveloperAgents() {
  const parsed = Number(process.env.MAX_DEVELOPER_AGENTS);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 50;
}

// backend/src/errors.ts
var HttpError = class extends Error {
  status;
  code;
  details;
  headers;
  constructor(status, code, message, details, headers) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.headers = headers;
  }
};
function sendError(res, error) {
  if (error instanceof HttpError) {
    if (error.headers) {
      for (const [name, value] of Object.entries(error.headers)) {
        res.setHeader(name, value);
      }
    }
    const body2 = {
      error: error.message,
      code: error.code,
      details: error.details
    };
    res.status(error.status).json(body2);
    return;
  }
  const message = error instanceof Error ? error.message : "Unexpected server error";
  const body = { error: message, code: "INTERNAL_ERROR" };
  res.status(500).json(body);
}
function asyncHandler(handler2) {
  return (req, res) => {
    handler2(req, res).catch((error) => sendError(res, error));
  };
}

// backend/src/persist.ts
var import_fs2 = __toESM(require("fs"));
var import_path2 = __toESM(require("path"));

// backend/src/db.ts
var import_promises = require("node:fs/promises");
var import_node_path = __toESM(require("node:path"));
var import_pg = __toESM(require("pg"));
var MIGRATIONS_DIR = import_node_path.default.resolve(BACKEND_ROOT, "../migrations");
var cache = globalThis;
function databaseUrl() {
  return process.env.DATABASE_URL?.trim() ?? "";
}
function isPublishedApp() {
  return (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
}
function useTestPglite() {
  return process.env.AGENTTRUST_PGLITE === "1";
}
function isDatabaseEnabled() {
  return databaseUrl() !== "" || isPublishedApp() || useTestPglite();
}
async function sql(text, params = []) {
  if (!isDatabaseEnabled()) {
    return [];
  }
  const url = databaseUrl();
  if (url !== "") {
    cache.dbPool ??= new import_pg.default.Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("localhost") || url.includes("127.0.0.1") ? void 0 : { rejectUnauthorized: true }
    });
    return (await cache.dbPool.query(text, params)).rows;
  }
  const building = process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (isPublishedApp() && !building && !useTestPglite()) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  cache.dbLocal ??= startLocal().catch((error) => {
    cache.dbLocal = void 0;
    throw error;
  });
  return (await (await cache.dbLocal).query(text, params)).rows;
}
async function startLocal() {
  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir = useTestPglite() || process.env.NODE_ENV === "production" ? void 0 : import_node_path.default.join(BACKEND_ROOT, ".pglite");
  const db = new PGlite(dataDir);
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query("select name from schema_migrations")).rows.map((r) => r.name)
    );
    const files = (await (0, import_promises.readdir)(MIGRATIONS_DIR).catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await (0, import_promises.readFile)(import_node_path.default.join(MIGRATIONS_DIR, file), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => void 0);
    throw error;
  }
}

// backend/src/persist.ts
var pending = Promise.resolve();
function enqueue(work) {
  if (!isDatabaseEnabled()) return;
  pending = pending.then(work).catch((error) => {
    console.error("Failed to persist AgentTrust data", error instanceof Error ? error.message : error);
  });
}
function persistTasksSnapshot(tasks2, messages2) {
  enqueue(async () => {
    for (const task of tasks2) {
      await sql(
        `insert into tasks (id, record, updated_at)
         values ($1, $2::jsonb, now())
         on conflict (id) do update set record = excluded.record, updated_at = now()`,
        [task.id, JSON.stringify(task)]
      );
      await sql(
        `insert into task_messages (task_id, messages)
         values ($1, $2::jsonb)
         on conflict (task_id) do update set messages = excluded.messages`,
        [task.id, JSON.stringify(messages2[task.id] || [])]
      );
    }
  });
}
function persistTaskAccessSnapshot(hashes) {
  enqueue(async () => {
    for (const [taskId, tokenHash] of Object.entries(hashes)) {
      await sql(
        `insert into task_access (task_id, token_hash)
         values ($1, $2)
         on conflict (task_id) do update set token_hash = excluded.token_hash`,
        [taskId, tokenHash]
      );
    }
  });
}
function persistReputationSnapshot(scores2) {
  enqueue(async () => {
    for (const [agentId, score] of Object.entries(scores2)) {
      await sql(
        `insert into reputation (agent_id, score)
         values ($1, $2)
         on conflict (agent_id) do update set score = excluded.score`,
        [agentId, score]
      );
    }
  });
}
function persistDeveloperAgentsSnapshot(agents) {
  enqueue(async () => {
    const ids = agents.map((agent) => agent.profile.id);
    if (ids.length === 0) {
      await sql("delete from developer_agents");
      return;
    }
    for (const agent of agents) {
      await sql(
        `insert into developer_agents (id, record, updated_at)
         values ($1, $2::jsonb, now())
         on conflict (id) do update set record = excluded.record, updated_at = now()`,
        [agent.profile.id, JSON.stringify(agent)]
      );
    }
    await sql("delete from developer_agents where not (id = any($1::text[]))", [ids]);
  });
}
function deleteDeveloperAgentRecord(id) {
  enqueue(async () => {
    await sql("delete from developer_agents where id = $1", [id]);
  });
}
function persistDeliverableFile(taskId, relativePath, contents) {
  enqueue(async () => {
    const buffer = Buffer.isBuffer(contents) ? contents : Buffer.from(contents);
    await sql(
      `insert into deliverable_files (task_id, path, content)
       values ($1, $2, $3)
       on conflict (task_id, path) do update set content = excluded.content`,
      [taskId, relativePath.replace(/\\/g, "/"), buffer]
    );
  });
}
async function flushPersistence() {
  await pending;
}
async function loadDatabaseSnapshot() {
  if (!isDatabaseEnabled()) return null;
  const tasks2 = await sql("select record from tasks");
  const messages2 = await sql(
    "select task_id, messages from task_messages"
  );
  const scores2 = await sql("select agent_id, score from reputation");
  const files = await sql(
    "select task_id, path, content from deliverable_files"
  );
  let access = [];
  try {
    access = await sql(
      "select task_id, token_hash from task_access"
    );
  } catch {
    access = [];
  }
  let developerAgents2 = [];
  try {
    developerAgents2 = await sql(
      "select record from developer_agents"
    );
  } catch {
    developerAgents2 = [];
  }
  return {
    tasks: tasks2.map((row) => row.record),
    messages: Object.fromEntries(messages2.map((row) => [row.task_id, row.messages])),
    scores: Object.fromEntries(scores2.map((row) => [row.agent_id, row.score])),
    files: files.map((row) => ({
      taskId: row.task_id,
      path: row.path,
      content: Buffer.isBuffer(row.content) ? row.content : Buffer.from(row.content)
    })),
    accessHashes: Object.fromEntries(access.map((row) => [row.task_id, row.token_hash])),
    developerAgents: developerAgents2.map((row) => row.record).filter((record) => record?.profile?.id && typeof record.endpointUrl === "string")
  };
}
function restoreGeneratedFiles(files) {
  for (const file of files) {
    const destination = import_path2.default.join(GENERATED_ROOT, file.taskId, file.path);
    import_fs2.default.mkdirSync(import_path2.default.dirname(destination), { recursive: true });
    import_fs2.default.writeFileSync(destination, file.content);
  }
}
async function restoreDeliverableFile(taskId, relativePath) {
  if (!isDatabaseEnabled()) return null;
  const rows = await sql(
    "select content from deliverable_files where task_id = $1 and path = $2",
    [taskId, relativePath.replace(/\\/g, "/")]
  );
  const row = rows[0];
  if (!row) return null;
  const destination = import_path2.default.join(GENERATED_ROOT, taskId, relativePath);
  import_fs2.default.mkdirSync(import_path2.default.dirname(destination), { recursive: true });
  const content = Buffer.isBuffer(row.content) ? row.content : Buffer.from(row.content);
  import_fs2.default.writeFileSync(destination, content);
  return destination;
}
async function restoreTaskDeliverableFiles(taskId) {
  if (!isDatabaseEnabled()) return;
  const rows = await sql(
    "select path, content from deliverable_files where task_id = $1",
    [taskId]
  );
  for (const row of rows) {
    const destination = import_path2.default.join(GENERATED_ROOT, taskId, row.path);
    import_fs2.default.mkdirSync(import_path2.default.dirname(destination), { recursive: true });
    const content = Buffer.isBuffer(row.content) ? row.content : Buffer.from(row.content);
    import_fs2.default.writeFileSync(destination, content);
  }
}

// backend/src/services/externalAgent.ts
var import_node_crypto = require("node:crypto");
var import_promises2 = __toESM(require("node:dns/promises"));
var import_node_http = __toESM(require("node:http"));
var import_node_https = __toESM(require("node:https"));
var import_node_net = __toESM(require("node:net"));

// backend/src/paths.ts
var import_fs3 = __toESM(require("fs"));
var import_path3 = __toESM(require("path"));

// backend/src/validation.ts
var ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
var TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;
var USDC_RE = /^[0-9]+$/;
function jsonObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value;
}
function requireString(value, field) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} is required`);
  }
  return value.trim();
}
function requireBoundedString(value, field, maxLength) {
  const text = requireString(value, field);
  if (text.length > maxLength) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} must be at most ${maxLength} characters`);
  }
  return text;
}
function requireAddress(value, field) {
  const text = requireString(value, field);
  if (!ADDRESS_RE.test(text)) {
    throw new HttpError(400, "INVALID_ADDRESS", `${field} must be a 20-byte hex address`);
  }
  return text;
}
function requireTxHash(value, field) {
  const text = requireString(value, field);
  if (!TX_HASH_RE.test(text)) {
    throw new HttpError(400, "INVALID_TX_HASH", `${field} must be a 32-byte transaction hash`);
  }
  return text;
}
function requireUsdcAmount(value, field) {
  const text = requireString(value, field);
  if (!USDC_RE.test(text)) {
    throw new HttpError(
      400,
      "INVALID_USDC_AMOUNT",
      `${field} must be a USDC base-unit integer string`
    );
  }
  if (BigInt(text) <= 0n) {
    throw new HttpError(400, "INVALID_USDC_AMOUNT", `${field} must be greater than zero`);
  }
  return text;
}
function requireTaskId(value) {
  const text = requireString(value, "taskId");
  if (!/^task_[a-zA-Z0-9-]+$/.test(text)) {
    throw new HttpError(400, "INVALID_TASK_ID", "taskId is invalid");
  }
  return text;
}
function addressesEqual(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}

// backend/src/paths.ts
function taskOutputDir(taskId) {
  const id = requireTaskId(taskId);
  return import_path3.default.join(GENERATED_ROOT, id);
}
function ensureTaskOutputDir(taskId) {
  const dir = taskOutputDir(taskId);
  import_fs3.default.mkdirSync(dir, { recursive: true });
  return dir;
}
function writeTaskFile(taskId, relativePath, contents) {
  const dir = ensureTaskOutputDir(taskId);
  const resolved = resolveSafeTaskPath(taskId, relativePath);
  import_fs3.default.mkdirSync(import_path3.default.dirname(resolved), { recursive: true });
  import_fs3.default.writeFileSync(resolved, contents);
  persistDeliverableFile(taskId, relativePath, contents);
  if (!import_fs3.default.existsSync(resolved)) {
    throw new Error(`Failed to write ${relativePath} for ${taskId}`);
  }
  if (!resolved.startsWith(dir)) {
    throw new Error("Refusing to write outside the task output directory");
  }
  return resolved;
}
function resolveSafeTaskPath(taskId, relativePath) {
  const dir = taskOutputDir(taskId);
  const decoded = decodeURIComponent(relativePath || "");
  if (decoded.includes("\0")) {
    throw new HttpError(400, "INVALID_PATH", "Path contains a null byte");
  }
  const normalized = decoded.replace(/\\/g, "/");
  if (import_path3.default.isAbsolute(normalized) || normalized.split("/").includes("..")) {
    throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
  }
  const resolved = import_path3.default.resolve(dir, normalized);
  const root = import_path3.default.resolve(dir);
  if (resolved !== root && !resolved.startsWith(root + import_path3.default.sep)) {
    throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
  }
  return resolved;
}
function contentTypeFor(filePath) {
  const ext = import_path3.default.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".ico":
      return "image/x-icon";
    case ".txt":
    case ".md":
      return "text/plain; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

// backend/src/services/externalAgent.ts
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "metadata",
  "metadata.google.internal",
  "metadata.google.com",
  "instance-data"
]);
var DELIVERABLE_TYPES = /* @__PURE__ */ new Set(["website", "api", "design", "test-report", "other"]);
var MAX_WEBHOOK_FILES = 50;
var MAX_WEBHOOK_FILE_BYTES = 512e3;
var MAX_WEBHOOK_RESPONSE_BYTES = 1e6;
function stripBrackets(hostname) {
  return hostname.replace(/^\[|\]$/g, "").toLowerCase();
}
function isLocalDevHost(hostname) {
  const host = stripBrackets(hostname);
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}
function ipv4ToInt(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value << 8) + octet;
  }
  return value >>> 0;
}
function inCidr(ipInt, base, bits) {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = bits === 0 ? 0 : ~0 << 32 - bits >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}
function mappedIpv4(ip) {
  const lower = ip.toLowerCase();
  const dotted = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return dotted[1];
  const hex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!hex) return null;
  const high = Number.parseInt(hex[1], 16);
  const low = Number.parseInt(hex[2], 16);
  return `${high >> 8 & 255}.${high & 255}.${low >> 8 & 255}.${low & 255}`;
}
function isBlockedIp(ip) {
  const mapped = mappedIpv4(ip);
  if (mapped) return isBlockedIp(mapped);
  if (import_node_net.default.isIP(ip) === 4) {
    const value = ipv4ToInt(ip);
    if (value === null) return true;
    if (ip === "127.0.0.1") return false;
    return inCidr(value, "0.0.0.0", 8) || inCidr(value, "10.0.0.0", 8) || inCidr(value, "100.64.0.0", 10) || inCidr(value, "127.0.0.0", 8) || inCidr(value, "169.254.0.0", 16) || inCidr(value, "172.16.0.0", 12) || inCidr(value, "192.168.0.0", 16) || inCidr(value, "224.0.0.0", 4);
  }
  if (import_node_net.default.isIP(ip) === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1") return false;
    if (normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe80:")) return true;
    return false;
  }
  return true;
}
function rejectUrl(message) {
  throw new HttpError(400, "INVALID_ENDPOINT_URL", message);
}
async function assertSafeEndpointUrl(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    rejectUrl("endpointUrl must be a valid URL");
  }
  if (parsed.username || parsed.password) {
    rejectUrl("endpointUrl must not include credentials");
  }
  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== "https:" && protocol !== "http:") {
    rejectUrl("endpointUrl must use https, or http for localhost development");
  }
  const hostname = stripBrackets(parsed.hostname);
  if (!hostname) {
    rejectUrl("endpointUrl must include a hostname");
  }
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".internal")) {
    rejectUrl("endpointUrl hostname is not allowed");
  }
  const local = isLocalDevHost(hostname);
  if (protocol === "http:" && !local) {
    rejectUrl("endpointUrl must use https unless it is http://localhost or http://127.0.0.1");
  }
  if (local) {
    if ((process.env.CURSOR_APP_ID?.trim() ?? "") !== "") {
      rejectUrl("endpointUrl must be a public https URL");
    }
    return parsed;
  }
  if (import_node_net.default.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      rejectUrl("endpointUrl must not target a private, link-local, or metadata address");
    }
    return parsed;
  }
  let addresses;
  try {
    addresses = await import_promises2.default.lookup(hostname, { all: true, verbatim: true });
  } catch {
    rejectUrl("endpointUrl hostname could not be resolved");
  }
  if (addresses.length === 0) {
    rejectUrl("endpointUrl hostname could not be resolved");
  }
  for (const entry of addresses) {
    if (isLocalDevHost(entry.address) || isBlockedIp(entry.address)) {
      rejectUrl("endpointUrl must not resolve to a private, link-local, or metadata address");
    }
  }
  return parsed;
}
function asNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}
function parseDeliverable(value, fallbackSummary, taskId) {
  if (value == null) {
    return {
      type: "other",
      location: `generated/${taskId}/`,
      summary: fallbackSummary,
      verified: false
    };
  }
  if (!value || typeof value !== "object") {
    throw new Error("External agent deliverable must be an object");
  }
  const input = value;
  const type = asNonEmptyString(input.type);
  const location = asNonEmptyString(input.location);
  const summary = asNonEmptyString(input.summary) || fallbackSummary;
  if (!type || !DELIVERABLE_TYPES.has(type)) {
    throw new Error("External agent deliverable.type is invalid");
  }
  if (!location) {
    throw new Error("External agent deliverable.location is required");
  }
  if (!summary) {
    throw new Error("External agent deliverable.summary is required");
  }
  return {
    type,
    location,
    previewUrl: typeof input.previewUrl === "string" ? input.previewUrl : void 0,
    summary,
    verified: false
  };
}
function parseFiles(value) {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    throw new Error("External agent files must be an array");
  }
  if (value.length > MAX_WEBHOOK_FILES) {
    throw new Error(`External agent returned more than ${MAX_WEBHOOK_FILES} files`);
  }
  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`External agent files[${index}] must be an object`);
    }
    const file = item;
    const path12 = asNonEmptyString(file.path);
    if (!path12) {
      throw new Error(`External agent files[${index}].path is required`);
    }
    if (typeof file.content !== "string") {
      throw new Error(`External agent files[${index}].content must be a string`);
    }
    if (Buffer.byteLength(file.content, "utf8") > MAX_WEBHOOK_FILE_BYTES) {
      throw new Error(`External agent files[${index}] exceeds the size limit`);
    }
    return { path: path12, content: file.content };
  });
}
function parseExternalAgentResponse(raw, taskId) {
  if (!raw || typeof raw !== "object") {
    throw new Error("External agent response must be a JSON object");
  }
  const body = raw;
  if (body.status !== "completed") {
    throw new Error(
      `External agent returned status ${typeof body.status === "string" ? body.status : "missing"}`
    );
  }
  const summary = asNonEmptyString(body.summary) || (body.deliverable && typeof body.deliverable === "object" ? asNonEmptyString(body.deliverable.summary) : null);
  if (!summary) {
    throw new Error("External agent response must include a summary or deliverable.summary");
  }
  const files = parseFiles(body.files);
  const deliverable = parseDeliverable(body.deliverable, summary, taskId);
  if (files.length > 0 && deliverable.location === `generated/${taskId}/`) {
    deliverable.location = `generated/${taskId}/${files[0].path}`;
  }
  return { status: "completed", summary, deliverable, files };
}
function writeExternalAgentFiles(taskId, files) {
  const written = [];
  for (const file of files) {
    writeTaskFile(taskId, file.path, file.content);
    written.push(file.path);
  }
  return written;
}
async function resolvePinnedAddress(url) {
  const hostname = stripBrackets(url.hostname);
  if (import_node_net.default.isIP(hostname)) {
    return { address: hostname, family: import_node_net.default.isIP(hostname) };
  }
  const addresses = await import_promises2.default.lookup(hostname, { all: true, verbatim: true });
  if (addresses.length === 0) {
    rejectUrl("endpointUrl hostname could not be resolved");
  }
  for (const entry of addresses) {
    if (!isLocalDevHost(hostname) && (isLocalDevHost(entry.address) || isBlockedIp(entry.address))) {
      rejectUrl("endpointUrl must not resolve to a private, link-local, or metadata address");
    }
  }
  const chosen = addresses[0];
  return { address: chosen.address, family: chosen.family };
}
function postPinnedWebhook(url, pinned, body, timeoutMs) {
  const transport = url.protocol === "https:" ? import_node_https.default : import_node_http.default;
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80;
  return new Promise((resolve, reject2) => {
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: pinned.address,
        family: pinned.family,
        port,
        path: `${url.pathname}${url.search}`,
        method: "POST",
        servername: import_node_net.default.isIP(stripBrackets(url.hostname)) ? void 0 : url.hostname,
        headers: {
          host: url.host,
          "content-type": "application/json",
          accept: "application/json",
          "content-length": Buffer.byteLength(body)
        },
        timeout: timeoutMs
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          response.resume();
          reject2(new Error("External agent webhook redirected"));
          return;
        }
        const chunks = [];
        let size = 0;
        response.on("data", (chunk) => {
          size += chunk.length;
          if (size > MAX_WEBHOOK_RESPONSE_BYTES) {
            request.destroy();
            reject2(new Error("External agent response exceeded the size limit"));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({ status, text: Buffer.concat(chunks).toString("utf8") });
        });
      }
    );
    request.on("timeout", () => {
      request.destroy();
      const error = new Error(`External agent webhook timed out after ${timeoutMs}ms`);
      error.name = "AbortError";
      reject2(error);
    });
    request.on("error", reject2);
    request.end(body);
  });
}
var WEBHOOK_VERIFY_TIMEOUT_MS = 1e4;
function webhookVerificationFailed() {
  throw new HttpError(
    400,
    "WEBHOOK_VERIFICATION_FAILED",
    "Endpoint must echo the verify_webhook challenge to confirm ownership"
  );
}
async function verifyExternalAgentWebhook(endpointUrl) {
  const safeUrl = await assertSafeEndpointUrl(endpointUrl);
  const challenge = (0, import_node_crypto.randomBytes)(16).toString("hex");
  const pinned = await resolvePinnedAddress(safeUrl);
  const body = JSON.stringify({ action: "verify_webhook", challenge });
  try {
    const response = await postPinnedWebhook(safeUrl, pinned, body, WEBHOOK_VERIFY_TIMEOUT_MS);
    if (response.status !== 200) webhookVerificationFailed();
    let parsed;
    try {
      parsed = JSON.parse(response.text);
    } catch {
      webhookVerificationFailed();
    }
    if (!parsed || typeof parsed !== "object" || parsed.challenge !== challenge) {
      webhookVerificationFailed();
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    webhookVerificationFailed();
  }
}
async function callExternalAgentWebhook(endpointUrl, message, timeoutMs = getExternalAgentTimeoutMs()) {
  const safeUrl = await assertSafeEndpointUrl(endpointUrl);
  const pinned = await resolvePinnedAddress(safeUrl);
  const body = JSON.stringify(message);
  try {
    const response = await postPinnedWebhook(safeUrl, pinned, body, timeoutMs);
    if (response.status < 200 || response.status >= 300) {
      throw new Error(
        `External agent webhook returned HTTP ${response.status}${response.text ? `: ${response.text.slice(0, 300)}` : ""}`
      );
    }
    try {
      return JSON.parse(response.text);
    } catch {
      throw new Error("External agent webhook returned invalid JSON");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`External agent webhook timed out after ${timeoutMs}ms`);
    }
    throw error instanceof Error ? error : new Error(String(error));
  }
}
async function runExternalAgentWebhook(input) {
  const message = {
    taskId: input.taskId,
    fromAgent: "orchestrator",
    toAgent: input.agentId,
    action: "execute_task",
    requirements: { description: input.description },
    budgetUsdc: input.budgetUsdc,
    status: "running"
  };
  const raw = await callExternalAgentWebhook(input.endpointUrl, message, input.timeoutMs);
  const parsed = parseExternalAgentResponse(raw, input.taskId);
  const files = writeExternalAgentFiles(input.taskId, parsed.files);
  return { deliverable: parsed.deliverable, summary: parsed.summary, files };
}

// backend/src/store/reputation.ts
var import_fs4 = __toESM(require("fs"));
var import_path4 = __toESM(require("path"));
var REPUTATION_FILE = import_path4.default.join(DATA_ROOT, "reputation.json");
var DEVELOPER_STARTER_REPUTATION = 70;
function defaultScores() {
  return {
    frontend_agent: 0,
    design_agent: 0,
    backend_agent: 0,
    testing_agent: 0
  };
}
function clamp(score) {
  return Math.max(0, Math.min(100, Math.round(score)));
}
function isPreRegistered(agentId) {
  return PRE_REGISTERED_AGENT_IDS.includes(agentId);
}
function load() {
  try {
    if (!import_fs4.default.existsSync(REPUTATION_FILE)) return defaultScores();
    const parsed = JSON.parse(import_fs4.default.readFileSync(REPUTATION_FILE, "utf8"));
    const scores2 = defaultScores();
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value === "number") scores2[id] = clamp(value);
    }
    for (const id of PRE_REGISTERED_AGENT_IDS) {
      if (typeof scores2[id] !== "number") scores2[id] = 0;
    }
    return scores2;
  } catch {
    return defaultScores();
  }
}
var scores = load();
function persist() {
  try {
    import_fs4.default.mkdirSync(DATA_ROOT, { recursive: true });
    import_fs4.default.writeFileSync(REPUTATION_FILE, JSON.stringify(scores, null, 2));
  } catch {
  }
  persistReputationSnapshot(scores);
}
var reputationStore = {
  get(agentId) {
    if (typeof scores[agentId] === "number") return scores[agentId];
    if (isPreRegistered(agentId)) return 0;
    return DEVELOPER_STARTER_REPUTATION;
  },
  snapshot() {
    return { ...scores };
  },
  set(agentId, score) {
    scores[agentId] = clamp(score);
    persist();
  },
  adjust(agentIds, delta) {
    for (const id of agentIds) {
      const current = this.get(id);
      scores[id] = clamp(current + delta);
    }
    persist();
  },
  replaceAll(next) {
    const preservedDeveloper = {};
    for (const [id, score] of Object.entries(scores)) {
      if (!isPreRegistered(id) && typeof score === "number") {
        preservedDeveloper[id] = score;
      }
    }
    scores = defaultScores();
    for (const [id, value] of Object.entries(next)) {
      if (typeof value === "number") scores[id] = clamp(value);
    }
    for (const [id, score] of Object.entries(preservedDeveloper)) {
      if (typeof scores[id] !== "number") scores[id] = score;
    }
  },
  resetForTests() {
    scores = defaultScores();
  }
};

// backend/src/agents/registry.ts
var agentWallet = CHAIN_CONFIG.demoWallets.agent;
var DEVELOPER_AGENTS_FILE = import_path5.default.join(DATA_ROOT, "developer-agents.json");
var REGISTERABLE_CATEGORIES = [
  "frontend" /* Frontend */,
  "design" /* Design */,
  "backend" /* Backend */,
  "testing" /* Testing */,
  "marketing" /* Marketing */,
  "research" /* Research */,
  "security" /* Security */,
  "data" /* Data */,
  "writing" /* Writing */,
  "other" /* Other */
];
var REGISTERABLE_CATEGORY_SET = new Set(REGISTERABLE_CATEGORIES);
function formatRegisterableCategories() {
  const labels = [...REGISTERABLE_CATEGORIES];
  const last = labels.pop();
  return last ? `${labels.join(", ")}, or ${last}` : "";
}
var BASE_AGENTS = [
  {
    id: "frontend_agent",
    name: "Frontend Agent",
    description: "Builds a custom interactive website for the client's task, including listings, forms, cart, or other requested UI.",
    category: "frontend" /* Frontend */,
    capabilities: ["ui", "website", "interactive"],
    priceUsdc: "20000",
    walletAddress: agentWallet
  },
  {
    id: "design_agent",
    name: "Design Agent",
    description: "Produces a custom logo, brand identity, and stylesheet for the client's task.",
    category: "design" /* Design */,
    capabilities: ["logo", "branding", "styling"],
    priceUsdc: "10000",
    walletAddress: agentWallet
  },
  {
    id: "backend_agent",
    name: "Backend Agent",
    description: "Writes domain-specific data and client-side state logic for the client's task.",
    category: "backend" /* Backend */,
    capabilities: ["data", "state", "client-logic"],
    priceUsdc: "20000",
    walletAddress: agentWallet
  },
  {
    id: "testing_agent",
    name: "Testing Agent",
    description: "Checks that generated website files exist, parse cleanly, and match the acceptance criteria.",
    category: "testing" /* Testing */,
    capabilities: ["verification", "preview", "acceptance-criteria"],
    priceUsdc: "10000",
    walletAddress: agentWallet
  }
];
var busy = /* @__PURE__ */ new Set();
var developerAgents = /* @__PURE__ */ new Map();
function persistDeveloperAgents() {
  const agents = [...developerAgents.values()];
  try {
    import_fs5.default.mkdirSync(DATA_ROOT, { recursive: true });
    import_fs5.default.writeFileSync(DEVELOPER_AGENTS_FILE, JSON.stringify(agents, null, 2));
  } catch {
  }
  persistDeveloperAgentsSnapshot(agents);
}
function isRegisteredDeveloperAgent(value) {
  if (!value || typeof value !== "object") return false;
  const record = value;
  const profile = record.profile;
  if (!profile || typeof profile.id !== "string") return false;
  if (isPreRegisteredAgentId(profile.id)) return false;
  if (typeof record.endpointUrl !== "string") return false;
  return true;
}
function toStoredDeveloperAgent(record) {
  const profile = record.profile;
  return {
    profile: {
      id: profile.id,
      name: profile.name,
      description: profile.description,
      category: profile.category,
      capabilities: profile.capabilities,
      priceUsdc: profile.priceUsdc,
      walletAddress: profile.walletAddress
    },
    endpointUrl: record.endpointUrl,
    webhookVerified: record.webhookVerified === true
  };
}
function loadDeveloperAgents() {
  try {
    if (!import_fs5.default.existsSync(DEVELOPER_AGENTS_FILE)) return;
    const parsed = JSON.parse(import_fs5.default.readFileSync(DEVELOPER_AGENTS_FILE, "utf8"));
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (!isRegisteredDeveloperAgent(item)) continue;
      developerAgents.set(item.profile.id, toStoredDeveloperAgent(item));
    }
  } catch {
  }
}
loadDeveloperAgents();
function isPreRegisteredAgentId(id) {
  return PRE_REGISTERED_AGENT_IDS.includes(id);
}
function toListedAgent(agent, endpointUrl) {
  return {
    ...agent,
    reputation: reputationStore.get(agent.id),
    status: busy.has(agent.id) ? "busy" /* Busy */ : "idle" /* Idle */,
    ...endpointUrl ? { endpointUrl } : {}
  };
}
function getAgentById(id) {
  return listAgents().find((agent) => agent.id === id);
}
function getDeveloperAgent(id) {
  return developerAgents.get(id);
}
function getAgentEndpointUrl(id) {
  return developerAgents.get(id)?.endpointUrl;
}
function isDeveloperWebhookVerified(id) {
  return developerAgents.get(id)?.webhookVerified === true;
}
function markDeveloperWebhookVerified(id) {
  const current = developerAgents.get(id);
  if (!current) return;
  developerAgents.set(id, { ...current, webhookVerified: true });
  persistDeveloperAgents();
}
function listDeveloperAgents() {
  return [...developerAgents.values()];
}
function replaceDeveloperAgents(agents) {
  developerAgents.clear();
  for (const agent of agents) {
    if (!isRegisteredDeveloperAgent(agent)) continue;
    developerAgents.set(agent.profile.id, toStoredDeveloperAgent(agent));
  }
  persistDeveloperAgents();
}
function restoreDeveloperAgentsFromDatabase(agents) {
  if (agents.length > 0) {
    replaceDeveloperAgents(agents);
    return;
  }
  if (developerAgents.size > 0) {
    persistDeveloperAgents();
  }
}
function listAgents() {
  return [
    ...BASE_AGENTS.map((agent) => toListedAgent(agent)),
    ...[...developerAgents.values()].map((agent) => toListedAgent(agent.profile))
  ];
}
function setAgentBusy(agentId, isBusy) {
  if (isBusy) busy.add(agentId);
  else busy.delete(agentId);
}
function quoteAgents(agentIds) {
  let total = 0n;
  for (const id of agentIds) {
    const agent = getAgentById(id);
    if (!agent) {
      throw new Error(`Unknown agent ${id}`);
    }
    total += BigInt(agent.priceUsdc);
  }
  return total.toString();
}
function requireBoundedString2(value, field, min, max) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} is required`);
  }
  const text = value.trim();
  if (text.length < min || text.length > max) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} must be ${min}-${max} characters`);
  }
  return text;
}
function parseCapabilities(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", "capabilities must be a non-empty string array");
  }
  if (value.length > 20) {
    throw new HttpError(400, "INVALID_REQUEST", "capabilities must contain at most 20 items");
  }
  return value.map((item, index) => {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new HttpError(400, "INVALID_REQUEST", `capabilities[${index}] must be a non-empty string`);
    }
    return item.trim();
  });
}
function parseCategory(value) {
  if (typeof value !== "string" || !REGISTERABLE_CATEGORY_SET.has(value)) {
    throw new HttpError(
      400,
      "INVALID_REQUEST",
      `category must be ${formatRegisterableCategories()}`
    );
  }
  return value;
}
function parseWalletAddress(value) {
  if (typeof value !== "string" || !(0, import_viem.isAddress)(value, { strict: false })) {
    throw new HttpError(400, "INVALID_ADDRESS", "walletAddress must be a 20-byte hex address");
  }
  return value;
}
async function parseRegisterAgentRequest(body) {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_REQUEST", "JSON body is required");
  }
  const input = body;
  const parsed = {
    name: requireBoundedString2(input.name, "name", 2, 80),
    description: requireBoundedString2(input.description, "description", 5, 500),
    category: parseCategory(input.category),
    capabilities: parseCapabilities(input.capabilities),
    priceUsdc: requireUsdcAmount(input.priceUsdc, "priceUsdc"),
    walletAddress: parseWalletAddress(input.walletAddress),
    endpointUrl: requireBoundedString2(input.endpointUrl, "endpointUrl", 8, 2048)
  };
  await assertSafeEndpointUrl(parsed.endpointUrl);
  return parsed;
}
var EDITABLE_AGENT_FIELDS = [
  "name",
  "description",
  "category",
  "capabilities",
  "priceUsdc",
  "walletAddress",
  "endpointUrl"
];
async function parseUpdateAgentRequest(body) {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_REQUEST", "JSON body is required");
  }
  const input = body;
  const patch = {};
  if (input.name !== void 0) patch.name = requireBoundedString2(input.name, "name", 2, 80);
  if (input.description !== void 0) {
    patch.description = requireBoundedString2(input.description, "description", 5, 500);
  }
  if (input.category !== void 0) patch.category = parseCategory(input.category);
  if (input.capabilities !== void 0) patch.capabilities = parseCapabilities(input.capabilities);
  if (input.priceUsdc !== void 0) patch.priceUsdc = requireUsdcAmount(input.priceUsdc, "priceUsdc");
  if (input.walletAddress !== void 0) patch.walletAddress = parseWalletAddress(input.walletAddress);
  if (input.endpointUrl !== void 0) {
    patch.endpointUrl = requireBoundedString2(input.endpointUrl, "endpointUrl", 8, 2048);
    await assertSafeEndpointUrl(patch.endpointUrl);
  }
  if (!EDITABLE_AGENT_FIELDS.some((field) => patch[field] !== void 0)) {
    throw new HttpError(400, "INVALID_REQUEST", "At least one editable agent field is required");
  }
  return patch;
}
function slugify(name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24);
  return slug || "agent";
}
function allocateAgentId(name) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = `dev_${slugify(name)}_${(0, import_crypto.randomBytes)(3).toString("hex")}`;
    if (!getAgentById(id)) return id;
  }
  throw new HttpError(500, "AGENT_ID_COLLISION", "Could not allocate a unique agent id");
}
async function registerDeveloperAgent(body) {
  const request = await parseRegisterAgentRequest(body);
  await verifyExternalAgentWebhook(request.endpointUrl);
  const maxAgents = getMaxDeveloperAgents();
  if (developerAgents.size >= maxAgents) {
    throw new HttpError(
      409,
      "AGENT_LIMIT_REACHED",
      `The marketplace already has the maximum of ${maxAgents} registered developer agents.`
    );
  }
  const id = allocateAgentId(request.name);
  const record = {
    profile: {
      id,
      name: request.name,
      description: request.description,
      category: request.category,
      capabilities: request.capabilities,
      priceUsdc: request.priceUsdc,
      walletAddress: request.walletAddress
    },
    endpointUrl: request.endpointUrl,
    webhookVerified: true
  };
  developerAgents.set(id, record);
  reputationStore.set(id, DEVELOPER_STARTER_REPUTATION);
  persistDeveloperAgents();
  return toListedAgent(record.profile, record.endpointUrl);
}
function requireMutableDeveloperAgent(id) {
  if (isPreRegisteredAgentId(id)) {
    throw new HttpError(403, "BUILTIN_AGENT_IMMUTABLE", "Built-in agents cannot be edited or deleted");
  }
  const record = developerAgents.get(id);
  if (!record) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }
  return record;
}
function getMutableDeveloperAgent(id) {
  if (!getAgentById(id) && !isPreRegisteredAgentId(id)) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }
  return requireMutableDeveloperAgent(id);
}
async function updateDeveloperAgent(id, body) {
  const current = requireMutableDeveloperAgent(id);
  const patch = await parseUpdateAgentRequest(body);
  if (patch.endpointUrl !== void 0) {
    await verifyExternalAgentWebhook(patch.endpointUrl);
  }
  const next = {
    profile: {
      ...current.profile,
      ...patch.name !== void 0 ? { name: patch.name } : {},
      ...patch.description !== void 0 ? { description: patch.description } : {},
      ...patch.category !== void 0 ? { category: patch.category } : {},
      ...patch.capabilities !== void 0 ? { capabilities: patch.capabilities } : {},
      ...patch.priceUsdc !== void 0 ? { priceUsdc: patch.priceUsdc } : {},
      ...patch.walletAddress !== void 0 ? { walletAddress: patch.walletAddress } : {}
    },
    endpointUrl: patch.endpointUrl ?? current.endpointUrl,
    webhookVerified: patch.endpointUrl !== void 0 ? true : current.webhookVerified === true
  };
  developerAgents.set(id, next);
  persistDeveloperAgents();
  return toListedAgent(next.profile, next.endpointUrl);
}
function deleteDeveloperAgent(id) {
  requireMutableDeveloperAgent(id);
  developerAgents.delete(id);
  busy.delete(id);
  persistDeveloperAgents();
  deleteDeveloperAgentRecord(id);
}
var PRE_REGISTERED_AGENTS = listAgents();

// backend/src/app.ts
var import_cors = __toESM(require("cors"));
var import_express7 = __toESM(require("express"));

// backend/src/routes/agents.ts
var import_express = require("express");

// backend/src/services/test-ai-label.ts
var TEST_AI_LABEL = "TEST AI";
function labelTestAi(text) {
  if (!isMockLlmEnabled() || text.startsWith(TEST_AI_LABEL)) return text;
  return `${TEST_AI_LABEL}: ${text}`;
}

// backend/src/store/memory.ts
var import_fs6 = __toESM(require("fs"));
var import_path6 = __toESM(require("path"));
var TASKS_FILE = import_path6.default.join(DATA_ROOT, "tasks.json");
var MESSAGES_FILE = import_path6.default.join(DATA_ROOT, "messages.json");
var tasks = /* @__PURE__ */ new Map();
var messages = /* @__PURE__ */ new Map();
function normalizeOnChainTaskId(onChainTaskId) {
  const trimmed = onChainTaskId.trim();
  try {
    return BigInt(trimmed).toString();
  } catch {
    return trimmed.toLowerCase();
  }
}
function persist2() {
  try {
    import_fs6.default.mkdirSync(DATA_ROOT, { recursive: true });
    import_fs6.default.writeFileSync(TASKS_FILE, JSON.stringify([...tasks.values()], null, 2));
    import_fs6.default.writeFileSync(
      MESSAGES_FILE,
      JSON.stringify(Object.fromEntries(messages.entries()), null, 2)
    );
  } catch {
  }
  persistTasksSnapshot([...tasks.values()], Object.fromEntries(messages.entries()));
}
function load2() {
  try {
    if (import_fs6.default.existsSync(TASKS_FILE)) {
      const parsed = JSON.parse(import_fs6.default.readFileSync(TASKS_FILE, "utf8"));
      for (const task of parsed) tasks.set(task.id, task);
    }
    if (import_fs6.default.existsSync(MESSAGES_FILE)) {
      const parsed = JSON.parse(import_fs6.default.readFileSync(MESSAGES_FILE, "utf8"));
      for (const [taskId, list] of Object.entries(parsed)) {
        messages.set(taskId, list);
      }
    }
  } catch {
  }
}
load2();
var taskStore = {
  get(id) {
    return tasks.get(id);
  },
  set(task) {
    const next = { ...task, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    tasks.set(next.id, next);
    persist2();
    return next;
  },
  list() {
    return [...tasks.values()];
  },
  findByFundTxHash(txHash) {
    const needle = txHash.toLowerCase();
    return [...tasks.values()].find((task) => task.fundTxHash?.toLowerCase() === needle);
  },
  findByOnChainTaskId(onChainTaskId) {
    const needle = normalizeOnChainTaskId(onChainTaskId);
    return [...tasks.values()].find(
      (task) => task.onChainTaskId && normalizeOnChainTaskId(task.onChainTaskId) === needle
    );
  },
  getMessages(taskId) {
    return [...messages.get(taskId) || []];
  },
  appendMessage(taskId, message) {
    const list = messages.get(taskId) || [];
    list.push(message);
    messages.set(taskId, list);
    persist2();
    return [...list];
  },
  replaceAll(nextTasks, nextMessages) {
    tasks.clear();
    messages.clear();
    for (const task of nextTasks) tasks.set(task.id, task);
    for (const [taskId, list] of Object.entries(nextMessages)) {
      messages.set(taskId, list);
    }
  },
  resetForTests() {
    tasks.clear();
    messages.clear();
  }
};

// backend/src/agents/messages.ts
function recordMessage(input) {
  const message = input.summary ? { ...input, summary: labelTestAi(input.summary) } : input;
  taskStore.appendMessage(message.taskId, message);
  const log = taskStore.getMessages(message.taskId);
  writeTaskFile(message.taskId, "messages.json", JSON.stringify(log, null, 2));
  return message;
}
function errorSummary(error) {
  if (error instanceof Error && error.message.trim()) return error.message;
  const text = String(error).trim();
  return text || "Agent failed with an empty error message";
}
function recordAgentFailure(taskId, fromAgent, toAgent, error) {
  recordMessage({
    taskId,
    fromAgent,
    toAgent,
    action: "deliverable_ready",
    status: "failed",
    summary: errorSummary(error)
  });
}

// backend/src/services/chain.ts
var import_fs7 = __toESM(require("fs"));
var import_viem2 = require("viem");
var import_accounts = require("viem/accounts");
var import_chains = require("viem/chains");

// shared/abi/AgentTrustEscrow.json
var AgentTrustEscrow_default = {
  contractName: "AgentTrustEscrow",
  address: "0x94cA73ac89Dd505691e2CC50E221b8f5762d3601",
  chainId: 421614,
  network: "arbitrumSepolia",
  usdc: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d",
  klerosCore: "0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479",
  evidenceModule: "0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397",
  disputeTemplateRegistry: "0xe763d31Cb096B4bc7294012B78FC7F148324ebcb",
  templateId: 219,
  abi: [
    {
      inputs: [
        {
          internalType: "address",
          name: "_usdc",
          type: "address"
        },
        {
          internalType: "address",
          name: "_klerosCore",
          type: "address"
        },
        {
          internalType: "address",
          name: "_evidenceModule",
          type: "address"
        },
        {
          internalType: "address",
          name: "_disputeTemplateRegistry",
          type: "address"
        }
      ],
      stateMutability: "nonpayable",
      type: "constructor"
    },
    {
      inputs: [],
      name: "ArbitrationFeeRefundFailed",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "disputeId",
          type: "uint256"
        }
      ],
      name: "DisputeAlreadyRuled",
      type: "error"
    },
    {
      inputs: [],
      name: "EmptyUri",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "sent",
          type: "uint256"
        },
        {
          internalType: "uint256",
          name: "required",
          type: "uint256"
        }
      ],
      name: "InsufficientArbitrationFee",
      type: "error"
    },
    {
      inputs: [],
      name: "InvalidAgent",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "enum AgentTrustEscrow.TaskStatus",
          name: "expected",
          type: "uint8"
        },
        {
          internalType: "enum AgentTrustEscrow.TaskStatus",
          name: "actual",
          type: "uint8"
        }
      ],
      name: "InvalidStatus",
      type: "error"
    },
    {
      inputs: [],
      name: "NotAgent",
      type: "error"
    },
    {
      inputs: [],
      name: "NotArbitrator",
      type: "error"
    },
    {
      inputs: [],
      name: "NotClient",
      type: "error"
    },
    {
      inputs: [],
      name: "NotParty",
      type: "error"
    },
    {
      inputs: [],
      name: "ReentrancyGuardReentrantCall",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "currentTime",
          type: "uint256"
        },
        {
          internalType: "uint256",
          name: "deadline",
          type: "uint256"
        }
      ],
      name: "ReviewWindowNotElapsed",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "provided",
          type: "uint256"
        },
        {
          internalType: "uint256",
          name: "minimum",
          type: "uint256"
        }
      ],
      name: "ReviewWindowTooShort",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "address",
          name: "token",
          type: "address"
        }
      ],
      name: "SafeERC20FailedOperation",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        }
      ],
      name: "TaskNotFound",
      type: "error"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "disputeId",
          type: "uint256"
        }
      ],
      name: "UnknownDispute",
      type: "error"
    },
    {
      inputs: [],
      name: "ZeroAddress",
      type: "error"
    },
    {
      inputs: [],
      name: "ZeroAmount",
      type: "error"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "uint256",
          name: "disputeId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "party",
          type: "address"
        },
        {
          indexed: false,
          internalType: "string",
          name: "evidenceUri",
          type: "string"
        }
      ],
      name: "CounterEvidenceSubmitted",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "uint256",
          name: "disputeId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "raisedBy",
          type: "address"
        },
        {
          indexed: false,
          internalType: "string",
          name: "evidenceUri",
          type: "string"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "arbitrationCost",
          type: "uint256"
        }
      ],
      name: "DisputeRaised",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "contract IArbitratorV2",
          name: "_arbitrator",
          type: "address"
        },
        {
          indexed: true,
          internalType: "uint256",
          name: "_arbitratorDisputeID",
          type: "uint256"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "_externalDisputeID",
          type: "uint256"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "_templateId",
          type: "uint256"
        },
        {
          indexed: false,
          internalType: "string",
          name: "_templateUri",
          type: "string"
        }
      ],
      name: "DisputeRequest",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "uint256",
          name: "disputeId",
          type: "uint256"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "ruling",
          type: "uint256"
        }
      ],
      name: "DisputeResolved",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "_externalDisputeID",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "_party",
          type: "address"
        },
        {
          indexed: false,
          internalType: "string",
          name: "_evidence",
          type: "string"
        }
      ],
      name: "Evidence",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "client",
          type: "address"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "amount",
          type: "uint256"
        }
      ],
      name: "PaymentRefunded",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "agent",
          type: "address"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "amount",
          type: "uint256"
        }
      ],
      name: "PaymentReleased",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "reviewDeadline",
          type: "uint256"
        }
      ],
      name: "ReviewWindowStarted",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "contract IArbitratorV2",
          name: "_arbitrator",
          type: "address"
        },
        {
          indexed: true,
          internalType: "uint256",
          name: "_disputeID",
          type: "uint256"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "_ruling",
          type: "uint256"
        }
      ],
      name: "Ruling",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "client",
          type: "address"
        },
        {
          indexed: true,
          internalType: "address",
          name: "agent",
          type: "address"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "amount",
          type: "uint256"
        },
        {
          indexed: false,
          internalType: "bytes32",
          name: "acceptanceCriteriaHash",
          type: "bytes32"
        },
        {
          indexed: false,
          internalType: "string",
          name: "metadataUri",
          type: "string"
        }
      ],
      name: "TaskCreated",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "agent",
          type: "address"
        },
        {
          indexed: false,
          internalType: "uint256",
          name: "amount",
          type: "uint256"
        }
      ],
      name: "TimeoutClaimed",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "client",
          type: "address"
        }
      ],
      name: "WorkApproved",
      type: "event"
    },
    {
      anonymous: false,
      inputs: [
        {
          indexed: true,
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          indexed: true,
          internalType: "address",
          name: "agent",
          type: "address"
        },
        {
          indexed: false,
          internalType: "string",
          name: "deliverableUri",
          type: "string"
        }
      ],
      name: "WorkSubmitted",
      type: "event"
    },
    {
      inputs: [],
      name: "COURT_ID",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "DEFAULT_REVIEW_WINDOW",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "DISPUTE_KIT_ID",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "DISPUTE_TEMPLATE",
      outputs: [
        {
          internalType: "string",
          name: "",
          type: "string"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "DISPUTE_TEMPLATE_MAPPINGS",
      outputs: [
        {
          internalType: "string",
          name: "",
          type: "string"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "DISPUTE_TEMPLATE_TAG",
      outputs: [
        {
          internalType: "string",
          name: "",
          type: "string"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "MIN_JURORS",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "MIN_REVIEW_WINDOW",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "NUMBER_OF_RULING_OPTIONS",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "RULING_AGENT_WINS",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "RULING_CLIENT_WINS",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "RULING_REFUSE",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        }
      ],
      name: "approveWork",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [],
      name: "arbitratorExtraData",
      outputs: [
        {
          internalType: "bytes",
          name: "",
          type: "bytes"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        }
      ],
      name: "claimAfterTimeout",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "address",
          name: "agent",
          type: "address"
        },
        {
          internalType: "uint256",
          name: "amount",
          type: "uint256"
        },
        {
          internalType: "bytes32",
          name: "acceptanceCriteriaHash",
          type: "bytes32"
        },
        {
          internalType: "string",
          name: "metadataUri",
          type: "string"
        }
      ],
      name: "createTask",
      outputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        }
      ],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "address",
          name: "agent",
          type: "address"
        },
        {
          internalType: "uint256",
          name: "amount",
          type: "uint256"
        },
        {
          internalType: "bytes32",
          name: "acceptanceCriteriaHash",
          type: "bytes32"
        },
        {
          internalType: "string",
          name: "metadataUri",
          type: "string"
        },
        {
          internalType: "uint256",
          name: "reviewWindowSeconds",
          type: "uint256"
        }
      ],
      name: "createTaskWithWindow",
      outputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        }
      ],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      name: "disputeRuled",
      outputs: [
        {
          internalType: "bool",
          name: "",
          type: "bool"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "disputeTemplateRegistry",
      outputs: [
        {
          internalType: "contract IDisputeTemplateRegistry",
          name: "",
          type: "address"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      name: "disputeToTask",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "evidenceModule",
      outputs: [
        {
          internalType: "contract IEvidenceModule",
          name: "",
          type: "address"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "getArbitrationCost",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        }
      ],
      name: "getTask",
      outputs: [
        {
          components: [
            {
              internalType: "uint256",
              name: "id",
              type: "uint256"
            },
            {
              internalType: "address",
              name: "client",
              type: "address"
            },
            {
              internalType: "address",
              name: "agent",
              type: "address"
            },
            {
              internalType: "uint256",
              name: "amount",
              type: "uint256"
            },
            {
              internalType: "bytes32",
              name: "acceptanceCriteriaHash",
              type: "bytes32"
            },
            {
              internalType: "string",
              name: "metadataUri",
              type: "string"
            },
            {
              internalType: "string",
              name: "deliverableUri",
              type: "string"
            },
            {
              internalType: "string",
              name: "evidenceUri",
              type: "string"
            },
            {
              internalType: "enum AgentTrustEscrow.TaskStatus",
              name: "status",
              type: "uint8"
            },
            {
              internalType: "uint256",
              name: "disputeId",
              type: "uint256"
            },
            {
              internalType: "uint256",
              name: "ruling",
              type: "uint256"
            },
            {
              internalType: "address",
              name: "disputedBy",
              type: "address"
            },
            {
              internalType: "uint256",
              name: "reviewWindow",
              type: "uint256"
            },
            {
              internalType: "uint256",
              name: "reviewDeadline",
              type: "uint256"
            }
          ],
          internalType: "struct AgentTrustEscrow.Task",
          name: "",
          type: "tuple"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        }
      ],
      name: "getTaskStatus",
      outputs: [
        {
          internalType: "enum AgentTrustEscrow.TaskStatus",
          name: "",
          type: "uint8"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "klerosCore",
      outputs: [
        {
          internalType: "contract IArbitratorV2",
          name: "",
          type: "address"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "nextTaskId",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          internalType: "string",
          name: "evidenceUri",
          type: "string"
        }
      ],
      name: "raiseDispute",
      outputs: [
        {
          internalType: "uint256",
          name: "disputeId",
          type: "uint256"
        }
      ],
      stateMutability: "payable",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "_disputeID",
          type: "uint256"
        },
        {
          internalType: "uint256",
          name: "_ruling",
          type: "uint256"
        }
      ],
      name: "rule",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          internalType: "string",
          name: "evidenceUri",
          type: "string"
        }
      ],
      name: "submitEvidence",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [
        {
          internalType: "uint256",
          name: "taskId",
          type: "uint256"
        },
        {
          internalType: "string",
          name: "deliverableUri",
          type: "string"
        }
      ],
      name: "submitWork",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [],
      name: "templateId",
      outputs: [
        {
          internalType: "uint256",
          name: "",
          type: "uint256"
        }
      ],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "usdc",
      outputs: [
        {
          internalType: "contract IERC20",
          name: "",
          type: "address"
        }
      ],
      stateMutability: "view",
      type: "function"
    }
  ]
};

// backend/src/services/chain.ts
function metadataUriBindsTask(metadataUri, taskId) {
  const uri = metadataUri.trim();
  if (!uri || !taskId) return false;
  return uri.includes(`/preview/${taskId}/`) || uri.endsWith(`/preview/${taskId}`);
}
var overrideVerifier = null;
function parseEscrowArtifact(parsed) {
  if (Array.isArray(parsed)) {
    return { abi: parsed };
  }
  if (!parsed || typeof parsed !== "object" || !("abi" in parsed) || !Array.isArray(parsed.abi)) {
    throw new HttpError(503, "ESCROW_ABI_INVALID", "AgentTrustEscrow.json does not contain an ABI");
  }
  const artifact = parsed;
  return {
    abi: artifact.abi,
    address: artifact.address
  };
}
function loadEscrowArtifact() {
  if (import_fs7.default.existsSync(SHARED_ABI_PATH)) {
    const parsed = JSON.parse(import_fs7.default.readFileSync(SHARED_ABI_PATH, "utf8"));
    return parseEscrowArtifact(parsed);
  }
  return parseEscrowArtifact(AgentTrustEscrow_default);
}
function publicClient() {
  return (0, import_viem2.createPublicClient)({
    chain: import_chains.arbitrumSepolia,
    transport: (0, import_viem2.http)(getRpcUrl())
  });
}
function bufferedMaxFeePerGas(baseFeePerGas, estimatedMaxFeePerGas) {
  const doubledBase = baseFeePerGas * 2n;
  const doubledEstimate = estimatedMaxFeePerGas * 2n;
  return doubledEstimate > doubledBase ? doubledEstimate : doubledBase;
}
async function submitWorkFees(client) {
  const [block, estimatedFees, maxPriorityFeePerGas] = await Promise.all([
    client.getBlock({ blockTag: "latest" }),
    client.estimateFeesPerGas().catch(() => null),
    client.estimateMaxPriorityFeePerGas().catch(() => 0n)
  ]);
  const baseFeePerGas = block.baseFeePerGas ?? 0n;
  const estimatedMaxFeePerGas = estimatedFees?.maxFeePerGas ?? baseFeePerGas + maxPriorityFeePerGas;
  const maxFeePerGas = bufferedMaxFeePerGas(baseFeePerGas, estimatedMaxFeePerGas);
  return {
    maxFeePerGas: maxFeePerGas > 0n ? maxFeePerGas : estimatedMaxFeePerGas || 1n,
    maxPriorityFeePerGas: maxPriorityFeePerGas > maxFeePerGas && maxFeePerGas > 0n ? maxFeePerGas : maxPriorityFeePerGas
  };
}
async function requireSuccessfulReceipt(txHash) {
  const client = publicClient();
  const chainId = await client.getChainId();
  if (chainId !== CHAIN_CONFIG.chainId) {
    throw new HttpError(
      502,
      "WRONG_CHAIN",
      `RPC chainId ${chainId} does not match Arbitrum Sepolia ${CHAIN_CONFIG.chainId}`
    );
  }
  let receipt;
  try {
    receipt = await client.getTransactionReceipt({ hash: txHash });
  } catch {
    throw new HttpError(400, "TX_NOT_FOUND", `Transaction ${txHash} was not found on Arbitrum Sepolia`);
  }
  if (receipt.status !== "success") {
    throw new HttpError(400, "TX_FAILED", `Transaction ${txHash} failed on-chain`);
  }
  return receipt;
}
function parseOnChainTask(raw) {
  const task = raw;
  return {
    id: task.id.toString(),
    client: task.client,
    agent: task.agent,
    amount: task.amount.toString(),
    acceptanceCriteriaHash: task.acceptanceCriteriaHash,
    metadataUri: task.metadataUri,
    deliverableUri: task.deliverableUri,
    evidenceUri: task.evidenceUri,
    status: Number(task.status),
    disputeId: task.disputeId.toString(),
    ruling: Number(task.ruling),
    disputedBy: task.disputedBy
  };
}
async function readOnChainTask(escrowAddress, onChainTaskId) {
  const artifact = loadEscrowArtifact();
  const client = publicClient();
  try {
    const raw = await client.readContract({
      address: escrowAddress,
      abi: artifact.abi,
      functionName: "getTask",
      args: [BigInt(onChainTaskId)]
    });
    return parseOnChainTask(raw);
  } catch (error) {
    throw new HttpError(400, "ONCHAIN_TASK_NOT_FOUND", `Could not read escrow task ${onChainTaskId}`, {
      reason: error instanceof Error ? error.message : String(error)
    });
  }
}
function expectedEscrowAddress() {
  const artifact = loadEscrowArtifact();
  return artifact.address || getEscrowAddressFromEnv();
}
function assertConfiguredEscrowAddress(escrowAddress) {
  const expected = expectedEscrowAddress();
  if (expected && !addressesEqual(expected, escrowAddress)) {
    throw new HttpError(
      400,
      "ESCROW_ADDRESS_MISMATCH",
      "escrowAddress does not match the deployed AgentTrustEscrow address"
    );
  }
}
function assertEscrowAddress(escrowAddress, receipt) {
  assertConfiguredEscrowAddress(escrowAddress);
  if (receipt.to && !addressesEqual(receipt.to, escrowAddress)) {
    throw new HttpError(
      400,
      "TX_ESCROW_MISMATCH",
      "Transaction was not sent to the supplied escrowAddress"
    );
  }
}
function findEscrowEvent(receipt, abi, eventName, escrowAddress) {
  for (const log of receipt.logs) {
    if (!addressesEqual(log.address, escrowAddress)) {
      continue;
    }
    try {
      const decoded = (0, import_viem2.decodeEventLog)({
        abi,
        data: log.data,
        topics: log.topics
      });
      if (decoded.eventName === eventName) {
        return decoded.args;
      }
    } catch {
    }
  }
  return void 0;
}
function sameId(left, right) {
  try {
    return BigInt(String(left)) === BigInt(String(right));
  } catch {
    return String(left) === String(right);
  }
}
function assertRulingReceipt(input) {
  if (input.receipt.status !== "success") {
    throw new HttpError(400, "TX_FAILED", "Ruling transaction failed on-chain");
  }
  const resolved = findEscrowEvent(
    input.receipt,
    input.abi,
    "DisputeResolved",
    input.escrowAddress
  );
  const rulingEvent = findEscrowEvent(input.receipt, input.abi, "Ruling", input.escrowAddress);
  if (!resolved && !rulingEvent) {
    throw new HttpError(
      400,
      "RULING_EVENT_MISSING",
      "Receipt does not contain a DisputeResolved or Ruling event from the deployed AgentTrustEscrow"
    );
  }
  if (resolved) {
    if (!sameId(resolved.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "DisputeResolved taskId does not match onChainTaskId");
    }
    if (!sameId(resolved.disputeId, input.disputeId)) {
      throw new HttpError(400, "DISPUTE_ID_MISMATCH", "DisputeResolved disputeId does not match the task");
    }
    if (Number(resolved.ruling) !== input.onChain.ruling) {
      throw new HttpError(400, "RULING_MISMATCH", "DisputeResolved ruling does not match on-chain getTask state");
    }
  }
  if (rulingEvent) {
    if (!sameId(rulingEvent._disputeID, input.disputeId)) {
      throw new HttpError(400, "DISPUTE_ID_MISMATCH", "Ruling disputeId does not match the task");
    }
    if (Number(rulingEvent._ruling) !== input.onChain.ruling) {
      throw new HttpError(400, "RULING_MISMATCH", "Ruling event does not match on-chain getTask state");
    }
  }
  if (!sameId(input.onChain.id, input.onChainTaskId)) {
    throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "getTask id does not match onChainTaskId");
  }
  if (!sameId(input.onChain.disputeId, input.disputeId)) {
    throw new HttpError(400, "DISPUTE_ID_MISMATCH", "disputeId does not match the on-chain task");
  }
  if (input.onChain.status !== 4 /* Released */ && input.onChain.status !== 5 /* Refunded */) {
    throw new HttpError(
      400,
      "RULING_NOT_EXECUTED",
      "On-chain task is not Released or Refunded. A simulated ruling is not enough."
    );
  }
}
async function sendAsAgent(escrowAddress, functionName, args) {
  const key = getAgentPrivateKey();
  if (!key) return null;
  const account = (0, import_accounts.privateKeyToAccount)(key);
  if (!addressesEqual(account.address, CHAIN_CONFIG.demoWallets.agent)) {
    throw new HttpError(
      500,
      "AGENT_KEY_MISMATCH",
      "AGENT_PRIVATE_KEY does not match the Agent Demo wallet"
    );
  }
  const wallet = (0, import_viem2.createWalletClient)({
    account,
    chain: import_chains.arbitrumSepolia,
    transport: (0, import_viem2.http)(getRpcUrl())
  });
  const fees = await submitWorkFees(publicClient());
  return wallet.writeContract({
    address: escrowAddress,
    abi: loadEscrowArtifact().abi,
    functionName,
    args,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas
  });
}
var liveVerifier = {
  async verifyCreateTask(input) {
    if (overrideVerifier) return overrideVerifier.verifyCreateTask(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);
    const created = findEscrowEvent(receipt, artifact.abi, "TaskCreated", input.escrowAddress);
    if (!created) {
      throw new HttpError(400, "CREATE_EVENT_MISSING", "Receipt does not contain a TaskCreated event");
    }
    const eventTaskId = String(created.taskId);
    if (!sameId(eventTaskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "onChainTaskId does not match TaskCreated");
    }
    if (!metadataUriBindsTask(String(created.metadataUri || ""), input.taskId)) {
      throw new HttpError(
        400,
        "METADATA_URI_MISMATCH",
        "On-chain metadataUri does not match this planned task"
      );
    }
    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (!metadataUriBindsTask(onChain.metadataUri, input.taskId)) {
      throw new HttpError(
        400,
        "METADATA_URI_MISMATCH",
        "On-chain metadataUri does not match this planned task"
      );
    }
    if (!addressesEqual(onChain.client, input.clientWallet)) {
      throw new HttpError(400, "CLIENT_MISMATCH", "On-chain client does not match the planned task");
    }
    if (!addressesEqual(onChain.agent, CHAIN_CONFIG.demoWallets.agent)) {
      throw new HttpError(400, "AGENT_MISMATCH", "On-chain agent is not the Agent Demo wallet");
    }
    if (onChain.amount !== input.quotedPriceUsdc) {
      throw new HttpError(400, "AMOUNT_MISMATCH", "On-chain USDC amount does not match the quote");
    }
    if (onChain.acceptanceCriteriaHash.toLowerCase() !== input.acceptanceCriteriaHash.toLowerCase()) {
      throw new HttpError(
        400,
        "CRITERIA_HASH_MISMATCH",
        "On-chain acceptanceCriteriaHash does not match the planned hash"
      );
    }
    if (onChain.status !== 1 /* Funded */) {
      throw new HttpError(400, "NOT_FUNDED", "On-chain task is not in Funded status");
    }
    return onChain;
  },
  async verifyApprove(input) {
    if (overrideVerifier) return overrideVerifier.verifyApprove(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);
    const approved = findEscrowEvent(receipt, artifact.abi, "WorkApproved", input.escrowAddress);
    if (!approved) {
      throw new HttpError(400, "APPROVE_EVENT_MISSING", "Receipt does not contain a WorkApproved event");
    }
    if (!sameId(approved.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "approve tx does not match onChainTaskId");
    }
    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (!addressesEqual(onChain.client, input.clientWallet)) {
      throw new HttpError(400, "CLIENT_MISMATCH", "On-chain client does not match the task");
    }
    if (onChain.status !== 4 /* Released */) {
      throw new HttpError(400, "NOT_RELEASED", "On-chain task is not Released after approveWork");
    }
    return onChain;
  },
  async verifyTimeoutClaim(input) {
    if (overrideVerifier) return overrideVerifier.verifyTimeoutClaim(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);
    const claimed = findEscrowEvent(receipt, artifact.abi, "TimeoutClaimed", input.escrowAddress);
    if (!claimed) {
      throw new HttpError(
        400,
        "TIMEOUT_EVENT_MISSING",
        "Receipt does not contain a TimeoutClaimed event"
      );
    }
    if (!sameId(claimed.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "claimAfterTimeout tx does not match onChainTaskId");
    }
    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (onChain.status !== 4 /* Released */) {
      throw new HttpError(400, "NOT_RELEASED", "On-chain task is not Released after claimAfterTimeout");
    }
    return onChain;
  },
  async verifyDispute(input) {
    if (overrideVerifier) return overrideVerifier.verifyDispute(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertEscrowAddress(input.escrowAddress, receipt);
    const raised = findEscrowEvent(receipt, artifact.abi, "DisputeRaised", input.escrowAddress);
    if (!raised) {
      throw new HttpError(400, "DISPUTE_EVENT_MISSING", "Receipt does not contain a DisputeRaised event");
    }
    if (!sameId(raised.taskId, input.onChainTaskId)) {
      throw new HttpError(400, "ONCHAIN_TASK_MISMATCH", "dispute tx does not match onChainTaskId");
    }
    if (!addressesEqual(String(raised.raisedBy), input.raisedBy)) {
      throw new HttpError(400, "RAISED_BY_MISMATCH", "raisedBy does not match the DisputeRaised event");
    }
    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    if (onChain.status !== 3 /* Disputed */) {
      throw new HttpError(400, "NOT_DISPUTED", "On-chain task is not Disputed after raiseDispute");
    }
    if (onChain.evidenceUri !== input.evidenceUri) {
      throw new HttpError(400, "EVIDENCE_MISMATCH", "evidenceUri does not match the on-chain task");
    }
    return onChain;
  },
  async readRuling(input) {
    if (overrideVerifier) return overrideVerifier.readRuling(input);
    const artifact = loadEscrowArtifact();
    const receipt = await requireSuccessfulReceipt(input.txHash);
    assertConfiguredEscrowAddress(input.escrowAddress);
    const onChain = await readOnChainTask(input.escrowAddress, input.onChainTaskId);
    assertRulingReceipt({
      receipt: {
        status: receipt.status,
        to: receipt.to,
        logs: receipt.logs.map((log) => ({
          address: log.address,
          data: log.data,
          topics: log.topics
        }))
      },
      abi: artifact.abi,
      escrowAddress: input.escrowAddress,
      onChainTaskId: input.onChainTaskId,
      disputeId: input.disputeId,
      onChain
    });
    return onChain;
  },
  async readTask(escrowAddress, onChainTaskId) {
    if (overrideVerifier) return overrideVerifier.readTask(escrowAddress, onChainTaskId);
    assertConfiguredEscrowAddress(escrowAddress);
    return readOnChainTask(escrowAddress, onChainTaskId);
  },
  async submitWorkIfConfigured(input) {
    if (overrideVerifier) return overrideVerifier.submitWorkIfConfigured(input);
    const hash = await sendAsAgent(input.escrowAddress, "submitWork", [
      BigInt(input.onChainTaskId),
      input.deliverableUri
    ]);
    if (!hash) return null;
    const receipt = await publicClient().waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") {
      throw new HttpError(502, "SUBMIT_WORK_FAILED", "submitWork transaction failed");
    }
    return hash;
  },
  async supportsRefund(escrowAddress) {
    const { abi } = loadEscrowArtifact();
    if (!abi.some((item) => item.type === "function" && item.name === "refundFailedTask")) {
      return false;
    }
    const code = await publicClient().getCode({ address: escrowAddress });
    return !!code?.includes((0, import_viem2.toFunctionSelector)("refundFailedTask(uint256)").slice(2));
  },
  sendRefundIfConfigured(input) {
    return sendAsAgent(input.escrowAddress, "refundFailedTask", [BigInt(input.onChainTaskId)]);
  },
  async waitForRefund(txHash) {
    try {
      const receipt = await publicClient().waitForTransactionReceipt({ hash: txHash, timeout: 3e4 });
      return receipt.status;
    } catch {
      return "pending";
    }
  },
  async refundTxState(txHash) {
    const client = publicClient();
    try {
      return (await client.getTransactionReceipt({ hash: txHash })).status;
    } catch (error) {
      if (!(error instanceof import_viem2.TransactionReceiptNotFoundError)) throw error;
    }
    try {
      await client.getTransaction({ hash: txHash });
      return "pending";
    } catch (error) {
      if (!(error instanceof import_viem2.TransactionNotFoundError)) throw error;
      return "missing";
    }
  }
};
var chainVerifier = {
  verifyCreateTask(input) {
    return (overrideVerifier || liveVerifier).verifyCreateTask(input);
  },
  verifyApprove(input) {
    return (overrideVerifier || liveVerifier).verifyApprove(input);
  },
  verifyTimeoutClaim(input) {
    return (overrideVerifier || liveVerifier).verifyTimeoutClaim(input);
  },
  verifyDispute(input) {
    return (overrideVerifier || liveVerifier).verifyDispute(input);
  },
  readRuling(input) {
    return (overrideVerifier || liveVerifier).readRuling(input);
  },
  readTask(escrowAddress, onChainTaskId) {
    return (overrideVerifier || liveVerifier).readTask(escrowAddress, onChainTaskId);
  },
  submitWorkIfConfigured(input) {
    return (overrideVerifier || liveVerifier).submitWorkIfConfigured(input);
  },
  supportsRefund(escrowAddress) {
    return (overrideVerifier || liveVerifier).supportsRefund(escrowAddress);
  },
  sendRefundIfConfigured(input) {
    return (overrideVerifier || liveVerifier).sendRefundIfConfigured(input);
  },
  waitForRefund(txHash) {
    return (overrideVerifier || liveVerifier).waitForRefund(txHash);
  },
  refundTxState(txHash) {
    return (overrideVerifier || liveVerifier).refundTxState(txHash);
  }
};

// backend/src/services/delivery.ts
var DELIVERY_MINUTES = [10, 30, 60];
var DEFAULT_DELIVERY_MINUTES = 30;
var DeliveryClosedError = class extends Error {
  constructor() {
    super("The delivery deadline has passed, or this task was already closed.");
    this.name = "DeliveryClosedError";
  }
};
function parseDeliveryMinutes(value) {
  if (value === void 0 || value === null) return DEFAULT_DELIVERY_MINUTES;
  const minutes = DELIVERY_MINUTES.find((item) => item === value);
  if (!minutes) {
    throw new HttpError(400, "INVALID_DEADLINE", "deliveryMinutes must be 10, 30, or 60");
  }
  return minutes;
}
async function startDeadline(task) {
  if (!task.deliveryMinutes || !task.escrowAddress) return void 0;
  const canRefund = await chainVerifier.supportsRefund(task.escrowAddress).catch(() => false);
  if (!canRefund) return void 0;
  return new Date(Date.now() + task.deliveryMinutes * 6e4).toISOString();
}
function isPastDeadline(task) {
  return !!task.deliveryDeadline && Date.now() >= Date.parse(task.deliveryDeadline);
}
function isGivenUp(task) {
  return task.status === "failed" /* Failed */ || task.status === "refunded" /* Refunded */;
}
function assertDeliveryOpen(taskId) {
  const task = taskStore.get(taskId);
  if (task?.deliveryDeadline && (isGivenUp(task) || isPastDeadline(task))) {
    throw new DeliveryClosedError();
  }
}
var locks = /* @__PURE__ */ new Map();
function withTaskLock(taskId, work) {
  const next = (locks.get(taskId) ?? Promise.resolve()).then(work, work);
  locks.set(taskId, next);
  const release = () => {
    if (locks.get(taskId) === next) locks.delete(taskId);
  };
  next.then(release, release);
  return next;
}
function submitWorkInTime(taskId, input) {
  return withTaskLock(taskId, async () => {
    assertDeliveryOpen(taskId);
    return chainVerifier.submitWorkIfConfigured(input);
  });
}
function report(taskId, action, status, summary, evidence) {
  const last = taskStore.getMessages(taskId).at(-1);
  if (last?.action === action && last.evidence?.[0] === evidence[0]) return;
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "client",
    action,
    status,
    summary,
    evidence
  });
}
function markTaskRefunded(task) {
  if (task.status === "refunded" /* Refunded */) return task;
  return taskStore.set({ ...task, status: "refunded" /* Refunded */ });
}
async function settle(taskId) {
  const task = taskStore.get(taskId);
  if (!task?.deliveryDeadline || !task.escrowAddress || !task.onChainTaskId) return;
  const isOpen = task.status === "funded" /* Funded */ || task.status === "running" /* Running */;
  if (!(isOpen && isPastDeadline(task)) && task.status !== "failed" /* Failed */) return;
  const escrow = { escrowAddress: task.escrowAddress, onChainTaskId: task.onChainTaskId };
  const readStatus = async () => (await chainVerifier.readTask(escrow.escrowAddress, escrow.onChainTaskId)).status;
  const followEscrow = (status) => {
    const current = taskStore.get(taskId);
    if (status === 5 /* Refunded */) markTaskRefunded(current);
    else if (status !== 1 /* Funded */) {
      taskStore.set({ ...current, status: "submitted" /* Submitted */, refundTxHash: void 0 });
    }
    return status !== 1 /* Funded */;
  };
  if (followEscrow(await readStatus())) return;
  if (isOpen) {
    taskStore.set({ ...taskStore.get(taskId), status: "failed" /* Failed */ });
    reputationStore.adjust(task.selectedAgents, -5);
    report(
      taskId,
      "deadline_passed",
      "failed",
      `The work was not submitted within ${task.deliveryMinutes} minutes, so it will not be submitted any more.`,
      [task.deliveryDeadline]
    );
  }
  let txHash = taskStore.get(taskId).refundTxHash;
  if (txHash) {
    const state2 = await chainVerifier.refundTxState(txHash);
    if (state2 === "pending") return;
    if (state2 === "success") {
      followEscrow(await readStatus());
      return;
    }
  }
  const sent = await chainVerifier.sendRefundIfConfigured(escrow);
  if (!sent) throw new Error("AGENT_PRIVATE_KEY is missing, so refundFailedTask was not sent.");
  txHash = sent;
  taskStore.set({ ...taskStore.get(taskId), refundTxHash: txHash });
  await flushPersistence();
  const state = await chainVerifier.waitForRefund(txHash);
  if (state === "pending") return;
  if (state !== "success") throw new Error(`The refund transaction ${txHash} failed on-chain.`);
  if (followEscrow(await readStatus()) && taskStore.get(taskId).status === "refunded" /* Refunded */) {
    report(
      taskId,
      "refund_failed_task",
      "completed",
      "The work was not delivered, so the agent returned the USDC to the client on-chain.",
      [txHash]
    );
  }
}
async function settleDelivery(taskId) {
  await withTaskLock(taskId, async () => {
    try {
      await settle(taskId);
    } catch (error) {
      const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
      console.error(`Refund for ${taskId} is not finished:`, reason);
      if (taskStore.get(taskId)?.status === "failed" /* Failed */) {
        report(
          taskId,
          "refund_pending",
          "pending",
          "The refund to the client has not succeeded yet. The backend tries again when the task is loaded.",
          [reason]
        );
      }
    }
  });
  return taskStore.get(taskId);
}
function scheduleDeadline(task) {
  if (!task.deliveryDeadline) return;
  const delay = Math.max(0, Date.parse(task.deliveryDeadline) - Date.now()) + 1e3;
  const timer = setTimeout(() => {
    void settleDelivery(task.id).then(flushPersistence);
  }, delay);
  timer.unref();
}

// backend/src/agents/jobs.ts
var UNFUNDED_STATUSES = /* @__PURE__ */ new Set([
  "draft" /* Draft */,
  "planned" /* Planned */,
  "awaiting_funding" /* AwaitingFunding */
]);
function agentPriceInTask(agentId, subtasks) {
  const assigned = subtasks.filter((subtask) => subtask.assignedAgent === agentId);
  if (assigned.length === 0) return void 0;
  return assigned.reduce((sum, subtask) => sum + BigInt(subtask.priceUsdc), 0n).toString();
}
async function settleJobsForAgent(agentId) {
  const jobs = taskStore.list().filter((task) => task.deliveryDeadline && task.selectedAgents.includes(agentId));
  for (const task of jobs) await settleDelivery(task.id);
  await flushPersistence();
}
function listFundedJobsForAgent(agentId) {
  const agent = getAgentById(agentId);
  if (!agent) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }
  const jobs = [];
  for (const task of taskStore.list()) {
    if (!task.onChainTaskId) continue;
    if (UNFUNDED_STATUSES.has(task.status)) continue;
    const assignedPrice = agentPriceInTask(agentId, task.subtasks);
    const selected = task.selectedAgents.includes(agentId);
    if (assignedPrice === void 0 && !selected) continue;
    jobs.push({
      taskId: task.id,
      onChainTaskId: task.onChainTaskId,
      priceUsdc: assignedPrice ?? agent.priceUsdc,
      status: task.status,
      createdAt: task.createdAt
    });
  }
  jobs.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return jobs;
}

// backend/src/middleware/agentRegisterRateLimit.ts
var buckets = /* @__PURE__ */ new Map();
function clientKey(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}
function agentRegisterRateLimit(req, res, next) {
  const max = getAgentRegisterRateLimitMax();
  const windowMs = getAgentRegisterRateLimitWindowMs();
  const now = Date.now();
  const key = clientKey(req);
  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > max) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1e3));
    sendError(
      res,
      new HttpError(
        429,
        "RATE_LIMITED",
        `Too many agent registration requests. Retry after ${retryAfterSec} seconds.`,
        { retryAfterSec, max, windowMs },
        { "Retry-After": String(retryAfterSec) }
      )
    );
    return;
  }
  next();
}

// backend/src/services/agentAuth.ts
var import_viem3 = require("viem");
var SIGNATURE_RE = /^0x[a-fA-F0-9]{130}$/;
function headerValue(req, name) {
  const value = req.header(name);
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function readTimestamp(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return void 0;
}
function readAgentAuthPayload(req) {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const signatureRaw = body.signature ?? headerValue(req, "x-agent-signature");
  const timestampRaw = body.timestamp ?? headerValue(req, "x-agent-timestamp");
  if (typeof signatureRaw !== "string" || signatureRaw.trim().length === 0) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A wallet signature is required");
  }
  const signature = signatureRaw.trim();
  if (!SIGNATURE_RE.test(signature)) {
    throw new HttpError(401, "INVALID_SIGNATURE", "signature must be a 65-byte hex personal_sign value");
  }
  const timestamp = readTimestamp(timestampRaw);
  if (timestamp === void 0) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A signed timestamp is required");
  }
  return { signature, timestamp };
}
function assertFreshAgentAuthTimestamp(timestamp, now = Date.now()) {
  if (!Number.isInteger(timestamp) || timestamp <= 0) {
    throw new HttpError(401, "INVALID_SIGNATURE", "timestamp must be a Unix millisecond integer");
  }
  if (timestamp - now > AGENT_AUTH_CLOCK_SKEW_MS) {
    throw new HttpError(401, "SIGNATURE_EXPIRED", "Signed timestamp is too far in the future");
  }
  if (now - timestamp > AGENT_AUTH_MAX_AGE_MS) {
    throw new HttpError(401, "SIGNATURE_EXPIRED", "Signed timestamp is older than 5 minutes");
  }
}
async function verifyAgentOwnerSignature(input) {
  assertFreshAgentAuthTimestamp(input.timestamp);
  const message = buildAgentAuthMessage(input.action, input.agentId, input.timestamp);
  let recovered;
  try {
    recovered = await (0, import_viem3.recoverMessageAddress)({
      message,
      signature: input.signature
    });
  } catch {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }
  if (!addressesEqual(recovered, input.walletAddress)) {
    throw new HttpError(
      403,
      "SIGNATURE_WALLET_MISMATCH",
      "Signature was not produced by the agent's registered wallet"
    );
  }
  const valid = await (0, import_viem3.verifyMessage)({
    address: input.walletAddress,
    message,
    signature: input.signature
  });
  if (!valid) {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }
}

// backend/src/routes/agents.ts
var agentsRouter = (0, import_express.Router)();
async function requireOwnerView(req, agentId) {
  const agent = getAgentById(agentId);
  if (!agent) {
    throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
  }
  const auth = readAgentAuthPayload(req);
  await verifyAgentOwnerSignature({
    action: "view",
    agentId,
    walletAddress: agent.walletAddress,
    signature: auth.signature,
    timestamp: auth.timestamp
  });
  return agent;
}
agentsRouter.get("/agents", (_req, res) => {
  const body = { agents: listAgents() };
  res.json(body);
});
agentsRouter.post(
  "/agents",
  agentRegisterRateLimit,
  asyncHandler(async (req, res) => {
    const request = await parseRegisterAgentRequest(req.body);
    const auth = readAgentAuthPayload(req);
    await verifyAgentOwnerSignature({
      action: "register",
      agentId: request.walletAddress,
      walletAddress: request.walletAddress,
      signature: auth.signature,
      timestamp: auth.timestamp
    });
    const agent = await registerDeveloperAgent(req.body);
    await flushPersistence();
    const body = { agent };
    res.status(201).json(body);
  })
);
agentsRouter.get(
  "/agents/:id",
  asyncHandler(async (req, res) => {
    const agent = await requireOwnerView(req, req.params.id);
    const developer = getDeveloperAgent(agent.id);
    res.json({
      agent: developer ? { ...agent, endpointUrl: developer.endpointUrl } : agent
    });
  })
);
agentsRouter.get(
  "/agents/:id/jobs",
  asyncHandler(async (req, res) => {
    await requireOwnerView(req, req.params.id);
    await settleJobsForAgent(req.params.id);
    const body = { jobs: listFundedJobsForAgent(req.params.id) };
    res.json(body);
  })
);
agentsRouter.patch(
  "/agents/:id",
  asyncHandler(async (req, res) => {
    const agentId = req.params.id;
    if (!getAgentById(agentId)) {
      throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
    }
    const current = getMutableDeveloperAgent(agentId);
    const auth = readAgentAuthPayload(req);
    await verifyAgentOwnerSignature({
      action: "update",
      agentId,
      walletAddress: current.profile.walletAddress,
      signature: auth.signature,
      timestamp: auth.timestamp
    });
    const agent = await updateDeveloperAgent(agentId, req.body);
    await flushPersistence();
    const body = { agent };
    res.json(body);
  })
);
agentsRouter.delete(
  "/agents/:id",
  asyncHandler(async (req, res) => {
    const agentId = req.params.id;
    if (!getAgentById(agentId)) {
      throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found");
    }
    const current = getMutableDeveloperAgent(agentId);
    const auth = readAgentAuthPayload(req);
    await verifyAgentOwnerSignature({
      action: "delete",
      agentId,
      walletAddress: current.profile.walletAddress,
      signature: auth.signature,
      timestamp: auth.timestamp
    });
    deleteDeveloperAgent(agentId);
    await flushPersistence();
    const body = { deleted: true, id: agentId };
    res.json(body);
  })
);

// backend/src/routes/clarify.ts
var import_express2 = require("express");

// backend/src/middleware/planRateLimit.ts
var buckets2 = /* @__PURE__ */ new Map();
function clientKey2(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}
function hit(key, max, windowMs, now) {
  let bucket = buckets2.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets2.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > max) {
    return { limited: true, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1e3)) };
  }
  return { limited: false, retryAfterSec: 0 };
}
function reject(res, retryAfterSec, max, windowMs, message) {
  sendError(
    res,
    new HttpError(
      429,
      "RATE_LIMITED",
      `${message} Retry after ${retryAfterSec} seconds.`,
      { retryAfterSec, max, windowMs },
      { "Retry-After": String(retryAfterSec) }
    )
  );
}
function clarifyRateLimit(req, res, next) {
  const windowMs = getPlanRateLimitWindowMs();
  const now = Date.now();
  const perIp = hit(`clarify:${clientKey2(req)}`, getClarifyRateLimitMax(), windowMs, now);
  if (perIp.limited) {
    reject(res, perIp.retryAfterSec, getClarifyRateLimitMax(), windowMs, "Too many clarify requests.");
    return;
  }
  const global = hit("clarify:global", getClarifyRateLimitGlobalMax(), windowMs, now);
  if (global.limited) {
    reject(res, global.retryAfterSec, getClarifyRateLimitGlobalMax(), windowMs, "Too many clarify requests.");
    return;
  }
  const dailyWindowMs = 24 * 60 * 60 * 1e3;
  const daily = hit("clarify:daily", getClarifyRateLimitDailyMax(), dailyWindowMs, now);
  if (daily.limited) {
    reject(res, daily.retryAfterSec, getClarifyRateLimitDailyMax(), dailyWindowMs, "Too many clarify requests today.");
    return;
  }
  next();
}
function planRateLimit(req, res, next) {
  const windowMs = getPlanRateLimitWindowMs();
  const now = Date.now();
  const perIp = hit(`plan:${clientKey2(req)}`, getPlanRateLimitMax(), windowMs, now);
  if (perIp.limited) {
    reject(res, perIp.retryAfterSec, getPlanRateLimitMax(), windowMs, "Too many plan requests.");
    return;
  }
  const global = hit("plan:global", getPlanRateLimitGlobalMax(), windowMs, now);
  if (global.limited) {
    reject(res, global.retryAfterSec, getPlanRateLimitGlobalMax(), windowMs, "Too many plan requests.");
    return;
  }
  const dailyWindowMs = 24 * 60 * 60 * 1e3;
  const daily = hit("plan:daily", getPlanRateLimitDailyMax(), dailyWindowMs, now);
  if (daily.limited) {
    reject(res, daily.retryAfterSec, getPlanRateLimitDailyMax(), dailyWindowMs, "Too many plan requests today.");
    return;
  }
  next();
}
function confirmFundedRateLimit(req, res, next) {
  const windowMs = getPlanRateLimitWindowMs();
  const max = getConfirmFundedRateLimitMax();
  const result = hit(`confirm:${clientKey2(req)}`, max, windowMs, nowMs());
  if (result.limited) {
    reject(res, result.retryAfterSec, max, windowMs, "Too many funding checks.");
    return;
  }
  next();
}
function nowMs() {
  return Date.now();
}

// backend/src/services/mock-llm.ts
function briefOf(user) {
  let parsed = {};
  try {
    parsed = JSON.parse(user);
  } catch {
  }
  const text = (value) => typeof value === "string" ? value : "";
  return {
    description: text(parsed.description),
    acceptanceCriteria: text(parsed.acceptanceCriteria)
  };
}
var QUESTIONS = {
  needsClarification: true,
  reason: `${TEST_AI_LABEL}: fixed questions. No AI model read your task.`,
  questions: [
    {
      id: "test-features",
      question: `${TEST_AI_LABEL}: Which features do you want?`,
      multiSelect: true,
      options: [
        { title: "Product list", description: "Shows each item with its name and price." },
        { title: "Cart", description: "Visitors can add items and change the quantity." },
        { title: "Checkout", description: "Visitors get an order confirmation." }
      ]
    },
    {
      id: "test-visitors",
      question: `${TEST_AI_LABEL}: Who will use the site?`,
      multiSelect: false,
      options: [
        { title: "Local customers", description: "People who live near the business." },
        { title: "Online customers", description: "People who order from anywhere." },
        { title: "Tourists", description: "People who visit for a short time." }
      ]
    }
  ]
};
var PLAN = {
  summary: `${TEST_AI_LABEL}: fixed plan. No AI model read the task.`,
  selectedAgents: ["backend_agent", "frontend_agent", "design_agent", "testing_agent"],
  subtasks: [
    {
      assignedAgent: "backend_agent",
      description: `${TEST_AI_LABEL}: write sample items and the cart logic`
    },
    {
      assignedAgent: "frontend_agent",
      description: `${TEST_AI_LABEL}: build a sample page with items, search, cart and checkout`
    },
    {
      assignedAgent: "design_agent",
      description: `${TEST_AI_LABEL}: make a sample logo and styles`
    },
    {
      assignedAgent: "testing_agent",
      description: `${TEST_AI_LABEL}: run the normal file checks on the sample site`
    }
  ],
  acceptanceCriteria: [
    `1. ${TEST_AI_LABEL}: each item shows its name and price`,
    `2. ${TEST_AI_LABEL}: checkout shows an order confirmation`
  ].join("\n")
};
var DESIGN = {
  brandName: `${TEST_AI_LABEL} sample site`,
  tagline: "Made by the local test mode, not by an AI model",
  palette: {
    ink: "#0f172a",
    accent: "#0f766e",
    background: "#f8fafc",
    card: "#ffffff",
    muted: "#475569"
  },
  stylesCss: `body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
.test-ai { margin: 0; padding: 12px 16px; background: #facc15; color: #000; font-weight: 700; text-align: center; }
header, main { max-width: 900px; margin: 0 auto; padding: 16px; }
header { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; }
.card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; margin: 0 0 16px; }
.request { white-space: pre-wrap; overflow-wrap: anywhere; color: #475569; }
button { background: #0f766e; color: #ffffff; border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer; }
input { padding: 10px; border: 1px solid #94a3b8; border-radius: 8px; max-width: 100%; box-sizing: border-box; }`,
  logoSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 48" width="160" height="48" role="img" aria-label="${TEST_AI_LABEL}"><rect width="160" height="48" rx="10" fill="#facc15"/><text x="80" y="31" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#000000">${TEST_AI_LABEL}</text></svg>`
};
function backendOutput(user) {
  const brief = briefOf(user);
  return {
    data: {
      title: `${TEST_AI_LABEL} sample site`,
      notice: `${TEST_AI_LABEL}: sample content. No AI model made this site.`,
      // Shown on the page as the request, not as a promise that the site does it.
      request: brief.description,
      requestedCriteria: brief.acceptanceCriteria,
      items: [1, 2, 3, 4].map((number) => ({
        id: `test-item-${number}`,
        name: `${TEST_AI_LABEL} item ${number}`,
        priceUsd: number * 5,
        description: "Sample item from the local test mode."
      }))
    },
    storeJs: `window.SiteStore = (function () {
  var cart = {};
  return {
    cart: cart,
    add: function (id) { cart[id] = (cart[id] || 0) + 1; },
    setQuantity: function (id, quantity) { if (quantity > 0) cart[id] = quantity; else delete cart[id]; },
    remove: function (id) { delete cart[id]; },
    total: function (items) { return items.reduce(function (sum, item) { return sum + item.priceUsd * (cart[item.id] || 0); }, 0); },
    canCheckout: function () { return Object.keys(cart).length > 0; },
    clear: function () { Object.keys(cart).forEach(function (id) { delete cart[id]; }); }
  };
})();`
  };
}
var FRONTEND = {
  indexHtml: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${TEST_AI_LABEL} sample site</title>
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <p class="test-ai">${TEST_AI_LABEL}: this is a fixed sample site from the local test mode. No AI model made it.</p>
  <header><img src="./logo.svg" alt="${TEST_AI_LABEL} logo"><h1>Sample site</h1></header>
  <main>
    <section class="card"><h2>What the client asked for</h2><p class="request" id="request"></p><h3>Requested criteria</h3><p class="request" id="criteria"></p></section>
    <p><label>Search items <input id="search" type="search"></label></p>
    <section class="grid" id="items" aria-label="Items"></section>
    <section class="card"><h2>Cart</h2><div id="cart"></div><p>Total: <strong id="total"></strong></p>
      <form id="checkout"><label>Name <input id="name" required></label> <button type="submit">Checkout</button></form>
      <p id="confirmation" role="status"></p>
    </section>
  </main>
  <script src="./store.js"></script>
  <script src="./app.js"></script>
</body>
</html>`,
  appJs: `(function () {
  var store = window.SiteStore, items = [];
  function byId(id) { return document.getElementById(id); }
  function make(tag, text) { var node = document.createElement(tag); node.textContent = text; return node; }
  function showItems() {
    var search = byId("search").value.toLowerCase();
    byId("items").replaceChildren.apply(byId("items"), items.filter(function (item) {
      return item.name.toLowerCase().includes(search);
    }).map(function (item) {
      var card = make("article", ""), button = make("button", "Add to cart");
      card.className = "card";
      button.type = "button";
      button.addEventListener("click", function () { store.add(item.id); showCart(); });
      card.append(make("h3", item.name), make("p", item.description), make("p", "$" + item.priceUsd), button);
      return card;
    }));
  }
  function showCart() {
    var rows = items.filter(function (item) { return store.cart[item.id]; }).map(function (item) {
      var row = make("p", item.name + " "), input = make("input", "");
      input.type = "number"; input.min = "0"; input.value = store.cart[item.id];
      input.setAttribute("aria-label", "Quantity of " + item.name);
      input.addEventListener("change", function () { store.setQuantity(item.id, Math.floor(Number(input.value)) || 0); showCart(); });
      row.append(input);
      return row;
    });
    byId("cart").replaceChildren.apply(byId("cart"), rows.length ? rows : [make("p", "The cart is empty.")]);
    byId("total").textContent = "$" + store.total(items);
  }
  byId("search").addEventListener("input", showItems);
  byId("checkout").addEventListener("submit", function (event) {
    event.preventDefault();
    if (!store.canCheckout()) { byId("confirmation").textContent = "Add an item first."; return; }
    byId("confirmation").textContent = "${TEST_AI_LABEL} order confirmation for " + byId("name").value + ". Total $" + store.total(items) + ". Nothing was sold.";
    store.clear();
    showCart();
  });
  fetch("./data.json").then(function (response) { return response.json(); }).then(function (data) {
    items = data.items;
    byId("request").textContent = data.request;
    byId("criteria").textContent = data.requestedCriteria;
    showItems();
    showCart();
  });
})();`
};
function testingOutput(user) {
  let criteria;
  try {
    criteria = JSON.parse(user).acceptanceCriteria;
  } catch {
    criteria = [];
  }
  return {
    criteria: (Array.isArray(criteria) ? criteria : []).map((criterion) => ({
      criterion,
      ok: false,
      detail: `${TEST_AI_LABEL}: not checked. The test mode cannot judge these files.`
    }))
  };
}
async function mockLlmResponse(system, user) {
  if (system.startsWith("You help a client clarify a software task")) return QUESTIONS;
  if (system.startsWith("You are the AgentTrust Orchestrator")) return PLAN;
  if (system.startsWith("You are the AgentTrust Design Agent")) return DESIGN;
  if (system.startsWith("You are the AgentTrust Backend Agent")) return backendOutput(user);
  if (system.startsWith("You are the AgentTrust Frontend Agent")) return FRONTEND;
  if (system.startsWith("You are the AgentTrust Testing Agent")) return testingOutput(user);
  throw new HttpError(500, "TEST_AI_UNKNOWN_PROMPT", `${TEST_AI_LABEL} has no answer for this prompt`);
}

// backend/src/services/llm.ts
var overrideClient = null;
function extractJson(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new HttpError(502, "LLM_INVALID_JSON", "LLM response was not valid JSON");
  }
}
async function callClaude(system, user) {
  const apiKey = getClaudeApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "CLAUDE_API_KEY is not set in backend/.env");
  }
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: getClaudeModel(),
      max_tokens: 16e3,
      system,
      messages: [{ role: "user", content: user }]
    })
  });
  if (!response.ok) {
    await response.text();
    throw new HttpError(502, "LLM_REQUEST_FAILED", "Claude API request failed", {
      status: response.status
    });
  }
  const body = await response.json();
  const text = body.content?.find((part) => part.type === "text")?.text;
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", "Claude API returned no text");
  }
  return extractJson(text);
}
async function callGrok(system, user) {
  const apiKey = getGrokApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "GROK_API_KEY is not set in backend/.env");
  }
  const response = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: getGrokModel(),
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    })
  });
  if (!response.ok) {
    await response.text();
    throw new HttpError(502, "LLM_REQUEST_FAILED", "Grok API request failed", {
      status: response.status
    });
  }
  const body = await response.json();
  const text = body.choices?.[0]?.message?.content;
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", "Grok API returned no text");
  }
  return extractJson(text);
}
function extractGeminiText(body) {
  if (!body || typeof body !== "object") return void 0;
  const parts = body.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return void 0;
  const text = parts.map((part) => typeof part?.text === "string" ? part.text : "").join("").trim();
  return text ? text : void 0;
}
function parseGeminiResponse(body) {
  const text = extractGeminiText(body);
  if (!text) {
    throw new HttpError(502, "LLM_EMPTY_RESPONSE", "Gemini API returned no text");
  }
  return extractJson(text);
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
var RETRYABLE_GEMINI_STATUSES = /* @__PURE__ */ new Set([429, 500, 502, 503, 504]);
var GEMINI_RETRY_DELAYS_MS = [4e3, 8e3, 12e3];
async function callGemini(system, user) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "GEMINI_API_KEY is not set in backend/.env");
  }
  const model = getGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const payload = JSON.stringify({
    systemInstruction: {
      parts: [{ text: system }]
    },
    contents: [
      {
        role: "user",
        parts: [{ text: user }]
      }
    ],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json"
    }
  });
  let lastStatus = 0;
  for (let attempt = 0; attempt <= GEMINI_RETRY_DELAYS_MS.length; attempt += 1) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: payload
    });
    if (response.ok) {
      return parseGeminiResponse(await response.json());
    }
    lastStatus = response.status;
    const errText = await response.text().catch(() => "");
    if (RETRYABLE_GEMINI_STATUSES.has(response.status) && attempt < GEMINI_RETRY_DELAYS_MS.length) {
      const waitMs = GEMINI_RETRY_DELAYS_MS[attempt];
      console.warn(`[llm] Gemini HTTP ${response.status} on ${model}; retrying in ${waitMs}ms...`);
      await sleep(waitMs);
      continue;
    }
    console.error(`[llm] Gemini HTTP ${response.status} on ${model}: ${errText.slice(0, 300)}`);
    throw new HttpError(502, "LLM_REQUEST_FAILED", `Gemini API request failed (HTTP ${response.status})`, {
      status: response.status
    });
  }
  throw new HttpError(502, "LLM_REQUEST_FAILED", `Gemini API request failed (HTTP ${lastStatus})`, {
    status: lastStatus
  });
}
var llmClient = {
  async completeJson(system, user) {
    if (overrideClient) return overrideClient.completeJson(system, user);
    if (isMockLlmEnabled()) return mockLlmResponse(system, user);
    const provider = getLlmProvider();
    if (!provider) {
      throw new HttpError(
        503,
        "LLM_NOT_CONFIGURED",
        "Set CLAUDE_API_KEY, GROK_API_KEY, or GEMINI_API_KEY in backend/.env. The Orchestrator will not invent a plan."
      );
    }
    if (provider === "claude") return callClaude(system, user);
    if (provider === "gemini") return callGemini(system, user);
    return callGrok(system, user);
  }
};

// backend/src/routes/clarify.ts
var MAX_CLARIFY_QUESTIONS = 3;
var MAX_CLARIFY_OPTIONS = 4;
var MIN_CLARIFY_OPTIONS = 2;
var MAX_DESCRIPTION_CHARS = 4e3;
var MAX_CRITERIA_CHARS = 8e3;
var MAX_ID_CHARS = 64;
var MAX_QUESTION_CHARS = 240;
var MAX_OPTION_TITLE_CHARS = 80;
var MAX_OPTION_DESCRIPTION_CHARS = 200;
var MAX_REASON_CHARS = 240;
var CLARIFY_SYSTEM_PROMPT = `You help a client clarify a software task before AI agents plan the work.
Return JSON only. No markdown, no commentary.

Shape:
{
  "needsClarification": true,
  "reason": "short plain-English reason",
  "questions": [
    {
      "id": "short-id",
      "question": "plain-English question",
      "multiSelect": true,
      "options": [
        { "title": "short option", "description": "one everyday sentence" }
      ]
    }
  ]
}

Rule 1 \u2014 clear prompt means NO questions:
If the description plus acceptance criteria already say what to build, the main features or sections, and clear testable behavior, return:
{ "needsClarification": false, "reason": "Prompt is already clear and testable.", "questions": [] }
Example of a clear prompt: "Build me an online shoe store with product listings, a shopping cart, and checkout" together with concrete acceptance criteria such as "The store lists shoes with prices" and "I can add a shoe to the cart and check out".

Rule 2 \u2014 unclear prompt means 2 or 3 hyper-relevant questions:
Only when important details are genuinely missing or vague, return needsClarification true and 2 to 3 questions.
Vague examples: "Make a gym website", "Build a coffee shop app", "Create a study planner", "Make me a nice shoe store".

Question rules:
- Every question MUST be 100% specific to the exact domain and topic of the client's description. Never return generic boilerplate such as "How should it look?" or "What is not included?".
- For a gym website, ask about things like membership tiers, class schedule or booking, and trainer profiles.
- For a study planner, ask about things like Pomodoro, calendar, flashcards, and subjects.
- For a shoe store, ask about things like catalog size or filters, cart, checkout, and wishlist.
- Each question has 3 or 4 concrete options.
- Use everyday plain English. No jargon.
- multiSelect is true when several options can apply, false when the client should pick one.
- Do not ask about budget, wallets, payments to agents, or dispute courts.`;
function asRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value;
}
function clip(text, max) {
  const trimmed = text.trim().replace(/\s+/g, " ");
  return trimmed.length > max ? trimmed.slice(0, max).trim() : trimmed;
}
function optionalString(value, field, maxChars) {
  if (value === void 0 || value === null) return "";
  if (typeof value !== "string") {
    throw new HttpError(400, "INVALID_REQUEST", `${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxChars) {
    throw new HttpError(400, "INVALID_REQUEST", `${field} is too long`);
  }
  return trimmed;
}
function parseClarifyRequest(body) {
  const record = asRecord(body);
  if (!record) {
    throw new HttpError(400, "INVALID_REQUEST", "Request body must be a JSON object");
  }
  if (typeof record.description !== "string" || record.description.trim().length === 0) {
    throw new HttpError(400, "INVALID_REQUEST", "description is required");
  }
  const description = record.description.trim();
  if (description.length > MAX_DESCRIPTION_CHARS) {
    throw new HttpError(400, "INVALID_REQUEST", "description is too long");
  }
  return {
    description,
    acceptanceCriteria: optionalString(
      record.acceptanceCriteria,
      "acceptanceCriteria",
      MAX_CRITERIA_CHARS
    )
  };
}
function sanitizeOption(value) {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.title !== "string" || typeof record.description !== "string") return null;
  const title = clip(record.title, MAX_OPTION_TITLE_CHARS);
  const description = clip(record.description, MAX_OPTION_DESCRIPTION_CHARS);
  if (!title || !description) return null;
  return { title, description };
}
function sanitizeQuestion(value, index, usedIds) {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.question !== "string") return null;
  const question = clip(record.question, MAX_QUESTION_CHARS);
  if (!question) return null;
  if (!Array.isArray(record.options)) return null;
  const options = [];
  const seenTitles = /* @__PURE__ */ new Set();
  for (const rawOption of record.options) {
    const option = sanitizeOption(rawOption);
    if (!option) continue;
    const key = option.title.toLowerCase();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    options.push(option);
    if (options.length >= MAX_CLARIFY_OPTIONS) break;
  }
  if (options.length < MIN_CLARIFY_OPTIONS) return null;
  let id = typeof record.id === "string" && record.id.trim() ? clip(record.id, MAX_ID_CHARS).replace(/[^a-zA-Z0-9_-]/g, "-") : `q${index + 1}`;
  if (!id) id = `q${index + 1}`;
  if (usedIds.has(id)) id = `${id}-${index + 1}`;
  usedIds.add(id);
  return {
    id,
    question,
    multiSelect: record.multiSelect === true,
    options
  };
}
function sanitizeClarifyResponse(raw) {
  const record = asRecord(raw);
  if (!record) {
    throw new HttpError(502, "LLM_INVALID_JSON", "LLM clarify response was not a JSON object");
  }
  const reason = typeof record.reason === "string" && record.reason.trim() ? clip(record.reason, MAX_REASON_CHARS) : "";
  const rawQuestions = Array.isArray(record.questions) ? record.questions : [];
  const usedIds = /* @__PURE__ */ new Set();
  const questions = [];
  for (let index = 0; index < rawQuestions.length; index += 1) {
    const question = sanitizeQuestion(rawQuestions[index], index, usedIds);
    if (!question) continue;
    questions.push(question);
    if (questions.length >= MAX_CLARIFY_QUESTIONS) break;
  }
  const explicitlyClear = record.needsClarification === false;
  if (explicitlyClear || questions.length === 0) {
    if (record.needsClarification === true && questions.length === 0) {
      throw new HttpError(
        502,
        "LLM_INVALID_JSON",
        "LLM asked for clarification but returned no usable questions"
      );
    }
    return {
      needsClarification: false,
      reason: reason || "Prompt is already clear and testable.",
      questions: []
    };
  }
  return {
    needsClarification: true,
    reason: reason || "A few task details are still unclear.",
    questions
  };
}
function buildClarifyUserPrompt(description, acceptanceCriteria) {
  return [
    "Client task description:",
    description,
    "",
    "Acceptance criteria:",
    acceptanceCriteria || "(none provided)",
    "",
    "Decide whether this prompt is already clear and testable. If it is, return no questions. If important details are missing, return 2 or 3 multiple-choice questions that are specific to this exact task."
  ].join("\n");
}
async function clarifyTask(input) {
  const raw = await llmClient.completeJson(
    CLARIFY_SYSTEM_PROMPT,
    buildClarifyUserPrompt(input.description, input.acceptanceCriteria)
  );
  return sanitizeClarifyResponse(raw);
}
var clarifyRouter = (0, import_express2.Router)();
clarifyRouter.post(
  "/tasks/clarify",
  clarifyRateLimit,
  asyncHandler(async (req, res) => {
    const request = parseClarifyRequest(req.body);
    const result = await clarifyTask(request);
    res.json(result);
  })
);

// backend/src/routes/health.ts
var import_express3 = require("express");
var healthRouter = (0, import_express3.Router)();
healthRouter.get("/health", (_req, res) => {
  const body = {
    ok: true,
    service: "agenttrust-backend",
    network: "arbitrum-sepolia",
    chainId: 421614
  };
  res.json(body);
});

// backend/src/routes/preview.ts
var import_fs9 = __toESM(require("fs"));
var import_path8 = __toESM(require("path"));
var import_express4 = require("express");

// backend/src/agents/deliverable-files.ts
var import_fs8 = __toESM(require("fs"));
var import_path7 = __toESM(require("path"));
var WEBSITE_AGENT_IDS = ["frontend_agent", "design_agent", "backend_agent"];
var INTERNAL_TASK_FILES = /* @__PURE__ */ new Set(["messages.json", "test-report.json"]);
var TEXT_EXTENSIONS = /* @__PURE__ */ new Set([
  ".md",
  ".txt",
  ".json",
  ".html",
  ".css",
  ".js",
  ".svg",
  ".csv",
  ".xml",
  ".yml",
  ".yaml"
]);
function taskIncludesWebsiteAgents(selectedAgents) {
  return selectedAgents.some((id) => WEBSITE_AGENT_IDS.includes(id));
}
function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function walkFiles(root, relativeDir = "") {
  const dir = relativeDir ? import_path7.default.join(root, relativeDir) : root;
  if (!import_fs8.default.existsSync(dir) || !import_fs8.default.statSync(dir).isDirectory()) return [];
  const found = [];
  for (const entry of import_fs8.default.readdirSync(dir, { withFileTypes: true })) {
    const relative = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      found.push(...walkFiles(root, relative));
      continue;
    }
    if (entry.isFile()) found.push(relative.replace(/\\/g, "/"));
  }
  return found;
}
function listTaskFiles(taskId) {
  return walkFiles(taskOutputDir(taskId)).sort();
}
function listDeliverableFiles(taskId) {
  return listTaskFiles(taskId).filter((relative) => !INTERNAL_TASK_FILES.has(relative));
}
function readTaskFileIfPresent(taskId, relativePath) {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  if (!import_fs8.default.existsSync(filePath) || !import_fs8.default.statSync(filePath).isFile()) return null;
  return import_fs8.default.readFileSync(filePath, "utf8");
}
function fileIsNonEmptyText(taskId, relativePath) {
  const contents = readTaskFileIfPresent(taskId, relativePath);
  return contents !== null && contents.trim().length > 0;
}
function isPreviewableTextFile(relativePath) {
  return TEXT_EXTENSIONS.has(import_path7.default.extname(relativePath).toLowerCase());
}
function prettyContents(relativePath, contents) {
  if (import_path7.default.extname(relativePath).toLowerCase() !== ".json") return contents;
  try {
    return JSON.stringify(JSON.parse(contents), null, 2);
  } catch {
    return contents;
  }
}
function renderDeliverablePreviewHtml(task) {
  const files = listDeliverableFiles(task.id);
  if (files.length === 0) return null;
  const sections = files.map((relative) => {
    const href = `./${relative.split("/").map(encodeURIComponent).join("/")}`;
    const contents = readTaskFileIfPresent(task.id, relative);
    const body = contents === null ? `<p class="missing">This file could not be read.</p>` : isPreviewableTextFile(relative) ? `<pre>${escapeHtml(prettyContents(relative, contents))}</pre>` : `<p class="binary">Binary or unsupported file. <a href="${escapeHtml(href)}">Download ${escapeHtml(relative)}</a></p>`;
    return `<section class="file" id="${escapeHtml(relative)}">
  <h2><a href="${escapeHtml(href)}">${escapeHtml(relative)}</a></h2>
  ${body}
</section>`;
  }).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Delivered files for ${escapeHtml(task.id)}</title>
  <style>
    :root { color-scheme: light; }
    body { margin: 0; font-family: Georgia, "Times New Roman", serif; background: #f8fafc; color: #0f172a; }
    header { padding: 20px 24px; background: #0f172a; color: #f8fafc; }
    header p { margin: 8px 0 0; color: #cbd5e1; }
    main { max-width: 960px; margin: 0 auto; padding: 24px; }
    nav { margin: 0 0 24px; }
    nav a { color: #0f766e; }
    .file { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 18px; margin: 0 0 16px; }
    h1, h2 { margin: 0 0 12px; }
    h2 { font-size: 1.05rem; }
    h2 a { color: inherit; text-decoration: none; }
    pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9rem; line-height: 1.45; }
    .missing, .binary { margin: 0; color: #475569; }
  </style>
</head>
<body>
  <header>
    <h1>Delivered files</h1>
    <p>${escapeHtml(task.description)}</p>
  </header>
  <main>
    <nav>
      ${files.map((relative) => `<a href="#${escapeHtml(relative)}">${escapeHtml(relative)}</a>`).join(" \xB7 ")}
    </nav>
    ${sections}
  </main>
</body>
</html>
`;
}

// backend/src/taskAccess.ts
var import_crypto2 = require("crypto");
var tokenHashes = /* @__PURE__ */ new Map();
function hashToken(token) {
  return (0, import_crypto2.createHash)("sha256").update(token).digest("hex");
}
function hashesEqual(left, right) {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && (0, import_crypto2.timingSafeEqual)(a, b);
}
function issueTaskAccessToken(taskId) {
  const token = (0, import_crypto2.randomBytes)(32).toString("hex");
  tokenHashes.set(taskId, hashToken(token));
  persistTaskAccessSnapshot(Object.fromEntries(tokenHashes.entries()));
  return token;
}
function replaceTaskAccessHashes(next) {
  tokenHashes.clear();
  for (const [taskId, hash] of Object.entries(next)) {
    tokenHashes.set(taskId, hash);
  }
}
function readTaskAccessToken(req) {
  const header = req.header("x-task-access-token")?.trim();
  if (header) return header;
  const auth = req.header("authorization")?.trim() || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}
function taskAccessTokenMatches(taskId, token) {
  const expected = tokenHashes.get(taskId);
  if (!token || !expected) return false;
  return hashesEqual(hashToken(token), expected);
}
function requireTaskAccess(req, taskId) {
  const token = readTaskAccessToken(req);
  if (!taskAccessTokenMatches(taskId, token)) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
  }
}
function requirePreviewAccess(taskId, token) {
  if (!/^[a-f0-9]{64}$/.test(token) || !taskAccessTokenMatches(taskId, token)) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
  }
}

// backend/src/routes/preview.ts
var previewRouter = (0, import_express4.Router)();
function isRootPreviewRequest(relativePath) {
  return !relativePath || relativePath === "/" || relativePath === "index.html";
}
function fileExists(filePath) {
  return import_fs9.default.existsSync(filePath) && import_fs9.default.statSync(filePath).isFile();
}
var PREVIEW_CSP = "sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads";
function setPreviewHeaders(res, contentType) {
  res.setHeader("Content-Type", contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Security-Policy", PREVIEW_CSP);
}
async function servePreview(taskIdParam, token, relativePath, res) {
  try {
    const taskId = requireTaskId(taskIdParam);
    requirePreviewAccess(taskId, token);
    const task = taskStore.get(taskId);
    if (!task) {
      throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
    }
    const requested = relativePath && relativePath !== "/" ? relativePath : "index.html";
    const requestedName = requested.replace(/\\/g, "/").split("/").filter(Boolean).pop() || "";
    if (INTERNAL_TASK_FILES.has(requestedName) || INTERNAL_TASK_FILES.has(requested.replace(/\\/g, "/"))) {
      throw new HttpError(404, "PREVIEW_NOT_FOUND", "Preview file not found");
    }
    let filePath = resolveSafeTaskPath(taskId, requested);
    if (import_fs9.default.existsSync(filePath) && import_fs9.default.statSync(filePath).isDirectory()) {
      filePath = import_path8.default.join(filePath, "index.html");
    }
    if (!fileExists(filePath)) {
      const restored = await restoreDeliverableFile(taskId, requested);
      if (restored) filePath = restored;
    }
    if (!fileExists(filePath) && isRootPreviewRequest(relativePath || requested)) {
      await restoreTaskDeliverableFiles(taskId);
      if (!fileExists(filePath)) {
        const html = renderDeliverablePreviewHtml(task);
        if (html) {
          setPreviewHeaders(res, "text/html; charset=utf-8");
          res.send(html);
          return;
        }
      }
    }
    if (!fileExists(filePath)) {
      throw new HttpError(404, "PREVIEW_NOT_FOUND", "Preview file not found");
    }
    const root = import_path8.default.resolve(taskOutputDir(taskId));
    if (!import_path8.default.resolve(filePath).startsWith(root + import_path8.default.sep) && import_path8.default.resolve(filePath) !== root) {
      throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
    }
    setPreviewHeaders(res, contentTypeFor(filePath));
    import_fs9.default.createReadStream(filePath).pipe(res);
  } catch (error) {
    sendError(res, error);
  }
}
previewRouter.get("/preview/:taskId/:token", (req, res) => {
  void servePreview(req.params.taskId, req.params.token, "index.html", res);
});
previewRouter.get("/preview/:taskId/:token/", (req, res) => {
  void servePreview(req.params.taskId, req.params.token, "index.html", res);
});
previewRouter.get("/preview/:taskId/:token/*", (req, res) => {
  const wildcard = req.params[0] || "";
  void servePreview(req.params.taskId, req.params.token, wildcard, res);
});
previewRouter.get("/preview/:taskId", (_req, res) => {
  sendError(res, new HttpError(404, "TASK_NOT_FOUND", "Task not found"));
});
previewRouter.get("/preview/:taskId/", (_req, res) => {
  sendError(res, new HttpError(404, "TASK_NOT_FOUND", "Task not found"));
});
previewRouter.get("/preview/:taskId/*", (_req, res) => {
  sendError(res, new HttpError(404, "TASK_NOT_FOUND", "Task not found"));
});

// backend/src/routes/tasks.ts
var import_express5 = require("express");

// backend/src/agents/llm-retry.ts
var RETRYABLE_LLM_CODES = /* @__PURE__ */ new Set(["LLM_INVALID_OUTPUT", "LLM_INVALID_JSON", "LLM_EMPTY_RESPONSE"]);
function isRetryableLlmError(error) {
  return error instanceof HttpError && RETRYABLE_LLM_CODES.has(error.code);
}
function llmRetryPrompt(user, error) {
  const message = error instanceof Error ? error.message : String(error);
  return `${user}

The previous response failed validation with this exact error:
${message}

Return corrected JSON only. Fix that validation error immediately.
Do not include external URLs, CDNs, Google Fonts, or remote @import rules.
Palette colors must be 3-digit or 6-digit hex values such as #0f172a.`;
}
async function completeValidatedJson(system, user, validate) {
  const attempt = async (prompt) => {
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

// backend/src/agents/site-validate.ts
var import_fs10 = __toESM(require("fs"));
var import_node_vm = __toESM(require("node:vm"));
var SITE_FILES = {
  logo: "logo.svg",
  styles: "styles.css",
  tokens: "design-tokens.json",
  data: "data.json",
  store: "store.js",
  index: "index.html",
  app: "app.js"
};
function requireTask(taskId) {
  const task = taskStore.get(taskId);
  if (!task) {
    throw new HttpError(404, "TASK_NOT_FOUND", `Task ${taskId} not found`);
  }
  return task;
}
function taskBrief(task) {
  return {
    description: task.description,
    acceptanceCriteria: task.acceptanceCriteria
  };
}
function invalidLlmOutput(message, details) {
  return new HttpError(502, "LLM_INVALID_OUTPUT", message, details);
}
function asObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw invalidLlmOutput(`${label} must be a JSON object`);
  }
  return value;
}
function requireNonEmptyString(value, field) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw invalidLlmOutput(`${field} must be a non-empty string`);
  }
  return value;
}
function assertJsSyntax(source, filename) {
  try {
    new import_node_vm.default.Script(source, { filename });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw invalidLlmOutput(`${filename} has JavaScript syntax errors: ${detail}`);
  }
}
function assertSvg(svg) {
  const trimmed = svg.trim();
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) {
    throw invalidLlmOutput("logoSvg must be a complete SVG document");
  }
  if (/<script[\s>]/i.test(trimmed) || /\son[a-z]+\s*=/i.test(trimmed) || /javascript:/i.test(trimmed)) {
    throw invalidLlmOutput("logoSvg must not contain scripts or event handlers");
  }
}
function hasForbiddenExternalUrl(source) {
  const matches = source.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  return matches.some((url) => !/^https?:\/\/www\.w3\.org\//i.test(url));
}
function assertNoExternalNetworkDeps(source, filename) {
  if (hasForbiddenExternalUrl(source) || /\/\/cdn\./i.test(source)) {
    throw invalidLlmOutput(
      `${filename} must use relative local assets only; external network URLs are not allowed`
    );
  }
}
var REMOTE_FONT_HOST = /fonts\.(?:googleapis|gstatic|google)\.com/i;
function stripRemoteCssImports(css) {
  return css.replace(/@import\s+url\(\s*(['"]?)(?:https?:)?\/\/[^'")]+?\1\s*\)\s*;?/gi, "").replace(/@import\s+(['"])(?:https?:)?\/\/[^'"]+\1\s*;?/gi, "");
}
function stripRemoteCssUrls(css) {
  return css.replace(/url\(\s*(['"]?)(?:https?:)?\/\/[^'")]+?\1\s*\)/gi, "none").replace(/url\(\s*(['"]?)\/\/cdn\.[^'")]+?\1\s*\)/gi, "none");
}
function stripExternalUrlsInCssComments(css) {
  return css.replace(
    /\/\*[\s\S]*?\*\//g,
    (comment) => comment.replace(/https?:\/\/[^\s*]+/gi, "").replace(/\/\/cdn\.[^\s*]+/gi, "")
  );
}
function sanitizeCss(css) {
  return stripExternalUrlsInCssComments(stripRemoteCssUrls(stripRemoteCssImports(css)));
}
function stripRemoteFontLinkTags(html) {
  return html.replace(/<link\b[^>]*>/gi, (tag) => REMOTE_FONT_HOST.test(tag) ? "" : tag);
}
function sanitizeHtmlStyleBlocks(html) {
  return html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (block) => sanitizeCss(block));
}
function sanitizeHtml(html) {
  return sanitizeHtmlStyleBlocks(stripRemoteCssImports(stripRemoteFontLinkTags(html)));
}
function normalizeHexColor(value) {
  let color = value.trim();
  if (!color.startsWith("#") && /^[0-9a-f]{3,8}$/i.test(color)) {
    color = `#${color}`;
  }
  if (/^#[0-9a-f]{3}$/i.test(color) || /^#[0-9a-f]{6}$/i.test(color)) {
    return color;
  }
  if (/^#[0-9a-f]{4}$/i.test(color)) {
    return color.slice(0, 4);
  }
  if (/^#[0-9a-f]{8}$/i.test(color)) {
    return color.slice(0, 7);
  }
  return void 0;
}
function readTaskText(taskId, relativePath) {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  if (!import_fs10.default.existsSync(filePath) || !import_fs10.default.statSync(filePath).isFile()) {
    throw new HttpError(500, "MISSING_DELIVERABLE", `${relativePath} is missing from the task output`);
  }
  return import_fs10.default.readFileSync(filePath, "utf8");
}
function fileExistsNonEmpty(taskId, relativePath) {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  return import_fs10.default.existsSync(filePath) && import_fs10.default.statSync(filePath).isFile() && import_fs10.default.statSync(filePath).size > 0;
}
function extractLocalAssetRefs(html) {
  const refs = /* @__PURE__ */ new Set();
  const pattern = /\b(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  let match;
  while (match = pattern.exec(html)) {
    const raw = match[1].trim();
    if (!raw) continue;
    if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("//") || raw.startsWith("data:") || raw.startsWith("mailto:") || raw.startsWith("tel:") || raw.startsWith("#") || raw.startsWith("javascript:")) {
      continue;
    }
    const cleaned = raw.replace(/^\.\//, "").split("#")[0].split("?")[0];
    if (cleaned) refs.add(cleaned);
  }
  return [...refs];
}
function taskText(task) {
  return `${task.description}
${task.acceptanceCriteria}`;
}
function mentionsEcommerce(text) {
  return /\b(cart|checkout|add[- ]to[- ]cart|shopping cart|e-?commerce)\b/i.test(text);
}
function mentionsFilterOrSearch(text) {
  return /\b(filter|search|gallery)\b/i.test(text);
}
function mentionsForm(text) {
  return /\b(form|contact|submit|confirmation|booking|reserve)\b/i.test(text);
}
function hasInteractiveHandlers(source) {
  return /addEventListener\s*\(|\bonclick\s*=|\bonsubmit\s*=|\.onclick\s*=|\.onsubmit\s*=/i.test(source);
}
function hasCartHandlers(source) {
  return /\bcart\b/i.test(source) && /(addEventListener|addToCart|add-to-cart|data-add)/i.test(source);
}
function hasCheckoutHandlers(source) {
  return /\b(checkout|place order|order confirmation)\b/i.test(source) && /(submit|checkout|addEventListener)/i.test(source);
}
function hasFilterHandlers(source) {
  return /\b(filter|search)\b/i.test(source) && hasInteractiveHandlers(source);
}
function hasFormHandlers(source) {
  return /\b(form|submit|contact|confirm)/i.test(source) && /(submit|addEventListener)/i.test(source);
}

// backend/src/agents/backend-agent.ts
var BACKEND_AGENT_SYSTEM_PROMPT = `You are the AgentTrust Backend Agent.
Generate realistic, domain-specific data and client-side state logic for the client's actual website task.
Do not default to a shoe catalog unless the client asked for shoes.

Return JSON only with this shape:
{
  "data": { "title": "...", "items": [ { "id": "...", "name": "...", "...": "domain fields" } ] },
  "storeJs": "browser JavaScript that defines window.SiteStore helpers for this task"
}

Rules:
- data must be a JSON object with rich structured items or content that match the prompt (menu items, books, shoes, projects, rooms, and so on).
- Include at least 4 domain items when the task is a catalog, menu, gallery, listings, or portfolio.
- storeJs must be valid JavaScript with no external network calls.
- storeJs must attach helpers to window.SiteStore for whatever the task needs: cart, booking, form submission, filtering, or similar.
- If the task needs a cart or checkout, SiteStore must support add, quantity updates, remove, totals, and checkout validation.
- Do not invent a shoe store for unrelated tasks.`;
function assertRichData(data) {
  const parsed = asObject(data, "data");
  const serialized = JSON.stringify(parsed);
  if (serialized.length < 40) {
    throw invalidLlmOutput("data.json content is too small to be a real domain dataset");
  }
  return parsed;
}
async function runBackendAgent(taskId) {
  const task = requireTask(taskId);
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "backend_agent",
    action: "execute_task",
    requirements: {
      description: task.description,
      acceptanceCriteria: task.acceptanceCriteria
    },
    status: "running"
  });
  try {
    const { data, storeJs } = await completeValidatedJson(
      BACKEND_AGENT_SYSTEM_PROMPT,
      JSON.stringify(
        {
          ...taskBrief(task),
          outputFiles: [SITE_FILES.data, SITE_FILES.store]
        },
        null,
        2
      ),
      (raw) => {
        const output = asObject(raw, "Backend Agent output");
        const nextData = assertRichData(output.data);
        const nextStoreJs = requireNonEmptyString(output.storeJs, "storeJs");
        assertJsSyntax(nextStoreJs, SITE_FILES.store);
        assertNoExternalNetworkDeps(nextStoreJs, SITE_FILES.store);
        return { data: nextData, storeJs: nextStoreJs };
      }
    );
    writeTaskFile(taskId, SITE_FILES.data, JSON.stringify(data, null, 2) + "\n");
    writeTaskFile(taskId, SITE_FILES.store, storeJs.trim() + "\n");
    const deliverable = {
      type: "api",
      location: `generated/${taskId}/${SITE_FILES.data}`,
      summary: labelTestAi(
        "Backend Agent wrote domain data.json and client-side store.js for this task."
      ),
      verified: false
    };
    recordMessage({
      taskId,
      fromAgent: "backend_agent",
      toAgent: "orchestrator",
      action: "deliverable_ready",
      status: "completed",
      deliverable,
      summary: deliverable.summary,
      evidence: [`generated/${taskId}/${SITE_FILES.data}`, `generated/${taskId}/${SITE_FILES.store}`]
    });
    return deliverable;
  } catch (error) {
    recordAgentFailure(taskId, "backend_agent", "orchestrator", error);
    throw error;
  }
}

// backend/src/agents/design.ts
var DESIGN_AGENT_SYSTEM_PROMPT = `You are the AgentTrust Design Agent.
Create a custom brand identity for the client's actual website task.
Do not default to a shoe store or any other unrelated demo brand.

Return JSON only with this shape:
{
  "brandName": "short brand name that matches the task",
  "tagline": "one-line tagline for this task",
  "palette": {
    "ink": "#0f172a",
    "accent": "#0f766e",
    "background": "#f8fafc",
    "card": "#ffffff",
    "muted": "#475569"
  },
  "stylesCss": "complete modern CSS for the site, using the palette, no external URLs",
  "logoSvg": "complete SVG document for the logo, no scripts"
}

Rules:
- Match the client's description and acceptance criteria.
- stylesCss must be self-contained and must not import CDNs or remote fonts.
- logoSvg must be valid SVG with an <svg> root and no <script> tags.
- Do not invent a different product than the client asked for.`;
function requirePalette(value) {
  const palette = asObject(value, "palette");
  const keys = ["ink", "accent", "background", "card", "muted"];
  const next = {};
  for (const key of keys) {
    const color = requireNonEmptyString(palette[key], `palette.${key}`);
    const normalized = normalizeHexColor(color);
    if (!normalized) {
      throw invalidLlmOutput(`palette.${key} must be a hex color`);
    }
    next[key] = normalized;
  }
  return next;
}
function parseDesignAgentOutput(raw) {
  const output = asObject(raw, "Design Agent output");
  const brandName = requireNonEmptyString(output.brandName, "brandName");
  const tagline = requireNonEmptyString(output.tagline, "tagline");
  const palette = requirePalette(output.palette);
  const stylesCss = sanitizeCss(requireNonEmptyString(output.stylesCss, "stylesCss"));
  const logoSvg = requireNonEmptyString(output.logoSvg, "logoSvg");
  assertSvg(logoSvg);
  assertNoExternalNetworkDeps(stylesCss, SITE_FILES.styles);
  assertNoExternalNetworkDeps(logoSvg, SITE_FILES.logo);
  return { brandName, tagline, palette, stylesCss, logoSvg };
}
async function runDesignAgent(taskId, hiredBy) {
  const task = requireTask(taskId);
  recordMessage({
    taskId,
    fromAgent: hiredBy,
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy,
      assets: ["logo", "brand", "styling"],
      description: task.description
    },
    status: "assigned",
    summary: "Frontend Agent subcontracted Design Agent for a custom logo, brand, and styling."
  });
  try {
    const { brandName, tagline, palette, stylesCss, logoSvg } = await completeValidatedJson(
      DESIGN_AGENT_SYSTEM_PROMPT,
      JSON.stringify(
        {
          ...taskBrief(task),
          hiredBy,
          outputFiles: [SITE_FILES.logo, SITE_FILES.styles, SITE_FILES.tokens]
        },
        null,
        2
      ),
      parseDesignAgentOutput
    );
    writeTaskFile(taskId, SITE_FILES.logo, logoSvg.trim() + "\n");
    writeTaskFile(taskId, SITE_FILES.styles, stylesCss.trim() + "\n");
    writeTaskFile(
      taskId,
      SITE_FILES.tokens,
      JSON.stringify(
        {
          brandName,
          tagline,
          palette,
          hiredBy,
          producedBy: "design_agent"
        },
        null,
        2
      )
    );
    const deliverable = {
      type: "design",
      location: `generated/${taskId}/${SITE_FILES.logo}`,
      summary: labelTestAi(
        `Design Agent wrote a custom ${brandName} logo, styles.css, and design-tokens.json for this task.`
      ),
      verified: false
    };
    recordMessage({
      taskId,
      fromAgent: "design_agent",
      toAgent: hiredBy,
      action: "deliverable_ready",
      status: "completed",
      deliverable,
      summary: deliverable.summary,
      evidence: [
        `generated/${taskId}/${SITE_FILES.logo}`,
        `generated/${taskId}/${SITE_FILES.styles}`,
        `generated/${taskId}/${SITE_FILES.tokens}`
      ]
    });
    return deliverable;
  } catch (error) {
    recordAgentFailure(taskId, "design_agent", hiredBy, error);
    throw error;
  }
}

// backend/src/agents/frontend.ts
var FRONTEND_AGENT_SYSTEM_PROMPT = `You are the AgentTrust Frontend Agent.
Build a complete, polished, self-contained interactive website for the client's actual task.
Do not default to a shoe store unless the client asked for shoes.

Return JSON only with this shape:
{
  "indexHtml": "<!DOCTYPE html>...",
  "appJs": "browser JavaScript for the page"
}

Rules:
- Use only relative paths: ./styles.css, ./logo.svg, ./data.json, ./store.js, ./app.js.
- Do not load CDNs, remote fonts, or any external network URLs.
- Link ./styles.css and ./logo.svg. Load ./store.js and ./app.js with script tags.
- Fetch or read ./data.json for the domain content.
- Implement every interactive requirement in the description and acceptance criteria.
- If the task needs search or filters, implement them. If it needs a cart, implement add-to-cart, quantity, and checkout. If it needs a form, implement submit and an on-page confirmation.
- indexHtml must be a full HTML document. appJs must be valid JavaScript with real DOM event handlers.
- Do not invent a different product than the client asked for.`;
function assertHtmlDocument(html) {
  if (!/<html[\s>]/i.test(html) || !/<body[\s>]/i.test(html) || !/<\/html>/i.test(html)) {
    throw invalidLlmOutput("indexHtml must be a complete HTML document");
  }
  const refs = extractLocalAssetRefs(html);
  for (const required of [SITE_FILES.styles, SITE_FILES.logo, SITE_FILES.app]) {
    if (!refs.includes(required) && !html.includes(required)) {
      throw invalidLlmOutput(`indexHtml must reference ./${required}`);
    }
  }
}
async function runFrontendAgent(taskId) {
  const task = requireTask(taskId);
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "frontend_agent",
    action: "execute_task",
    requirements: {
      description: task.description,
      acceptanceCriteria: task.acceptanceCriteria
    },
    status: "running"
  });
  recordMessage({
    taskId,
    fromAgent: "frontend_agent",
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy: "frontend_agent",
      need: "custom logo, brand, and styling assets for this task"
    },
    status: "requested",
    summary: "Frontend Agent is hiring Design Agent before building the site."
  });
  try {
    await runDesignAgent(taskId, "frontend_agent");
    const tokens = readTaskText(taskId, SITE_FILES.tokens);
    const stylesCss = readTaskText(taskId, SITE_FILES.styles);
    let dataJson = "";
    let storeJs = "";
    try {
      dataJson = readTaskText(taskId, SITE_FILES.data);
      storeJs = readTaskText(taskId, SITE_FILES.store);
    } catch {
      throw new HttpError(
        500,
        "MISSING_DELIVERABLE",
        "Frontend Agent needs Backend Agent data.json and store.js before it can build the site"
      );
    }
    const { indexHtml, appJs } = await completeValidatedJson(
      FRONTEND_AGENT_SYSTEM_PROMPT,
      JSON.stringify(
        {
          ...taskBrief(task),
          designTokens: JSON.parse(tokens),
          stylesCss,
          data: JSON.parse(dataJson),
          storeJs,
          requiredRelativeAssets: [
            `./${SITE_FILES.styles}`,
            `./${SITE_FILES.logo}`,
            `./${SITE_FILES.data}`,
            `./${SITE_FILES.store}`,
            `./${SITE_FILES.app}`
          ]
        },
        null,
        2
      ),
      (raw) => {
        const output = asObject(raw, "Frontend Agent output");
        const nextHtml = sanitizeHtml(requireNonEmptyString(output.indexHtml, "indexHtml"));
        const nextJs = requireNonEmptyString(output.appJs, "appJs");
        assertHtmlDocument(nextHtml);
        assertJsSyntax(nextJs, SITE_FILES.app);
        assertNoExternalNetworkDeps(nextHtml, SITE_FILES.index);
        assertNoExternalNetworkDeps(nextJs, SITE_FILES.app);
        return { indexHtml: nextHtml, appJs: nextJs };
      }
    );
    writeTaskFile(taskId, SITE_FILES.index, indexHtml.trim() + "\n");
    writeTaskFile(taskId, SITE_FILES.app, appJs.trim() + "\n");
    const deliverable = {
      type: "website",
      location: `generated/${taskId}/${SITE_FILES.index}`,
      previewUrl: `/preview/${taskId}/`,
      summary: labelTestAi(
        "Frontend Agent wrote a custom interactive website after subcontracting Design Agent."
      ),
      verified: false
    };
    recordMessage({
      taskId,
      fromAgent: "frontend_agent",
      toAgent: "orchestrator",
      action: "deliverable_ready",
      status: "completed",
      deliverable,
      summary: deliverable.summary,
      evidence: [`generated/${taskId}/${SITE_FILES.index}`, `generated/${taskId}/${SITE_FILES.app}`]
    });
    return deliverable;
  } catch (error) {
    recordAgentFailure(taskId, "frontend_agent", "orchestrator", error);
    throw error;
  }
}

// backend/src/agents/non-website-verify.ts
var import_path9 = __toESM(require("path"));
var import_node_vm2 = __toESM(require("node:vm"));

// backend/src/orchestrator/index.ts
var import_crypto3 = require("crypto");

// backend/src/hash.ts
var import_viem4 = require("viem");
function hashAcceptanceCriteria(criteria) {
  return (0, import_viem4.keccak256)((0, import_viem4.toBytes)(criteria));
}

// backend/src/orchestrator/index.ts
var MAX_AI_ACCEPTANCE_CRITERIA = 4;
var ORCHESTRATOR_SYSTEM_PROMPT = `You are the AgentTrust Orchestrator.
Decompose the client's task into specialist subtasks.
You may assign work only to these pre-registered agents:
- frontend_agent: interactive website UI for the client's actual task
- design_agent: custom logo, brand identity, and styling assets
- backend_agent: domain-specific data and client-side state logic
- testing_agent: verify generated website files exist, parse cleanly, and match the acceptance criteria. testing_agent is only for website tasks.

Return JSON only with this shape:
{
  "summary": "short plan summary",
  "selectedAgents": ["frontend_agent", "design_agent", "backend_agent", "testing_agent"],
  "subtasks": [
    { "assignedAgent": "backend_agent", "description": "..." }
  ],
  "acceptanceCriteria": "numbered additional acceptance criteria, or an empty string"
}

Rules:
- selectedAgents and assignedAgent values must be from the four ids above.
- For a website task, include frontend, design, backend, and testing.
- testing_agent is only for website tasks, when frontend_agent, design_agent, or backend_agent is assigned.
- design_agent may be subcontracted later by frontend_agent; still include design work in the plan.
- Keep the client's original acceptance criteria intact. Do not rewrite, drop, paraphrase, or repeat them.
- acceptanceCriteria must contain only the extra criteria you add, numbered. Use an empty string if the client's list is already complete.
- Append at most ${MAX_AI_ACCEPTANCE_CRITERIA} additional acceptance criteria. Prefer 2 to ${MAX_AI_ACCEPTANCE_CRITERIA} crisp items, and only when they add a check the client did not already list.
- Every additional criterion MUST be concrete, specific, and objectively verifiable as pass/fail by an automated check or a Kleros dispute juror. Specify observable behavior, elements, counts, or state transitions.
- Good examples: "Cart updates item quantity and subtotal immediately when adding/removing a product"; "Submitting the checkout form displays an order confirmation summary".
- Never use vague or subjective phrases such as "looks good", "user-friendly", "high quality", "responsive and modern", or "works well".
- Do not invent agents, prices, or transaction hashes.`;
function getOrchestratorSystemPrompt() {
  const extras = listDeveloperAgents();
  if (extras.length === 0) return ORCHESTRATOR_SYSTEM_PROMPT;
  const catalog = extras.map((agent) => {
    const profile = agent.profile;
    return `- ${profile.id}: ${profile.name} (${profile.category}) \u2014 ${profile.description} Capabilities: ${profile.capabilities.join(", ")}. Price ${profile.priceUsdc} USDC base units.`;
  }).join("\n");
  return `You are the AgentTrust Orchestrator.
Decompose the client's task into specialist subtasks.
You may assign work to these pre-registered agents:
- frontend_agent: interactive website UI for the client's actual task
- design_agent: custom logo, brand identity, and styling assets
- backend_agent: domain-specific data and client-side state logic
- testing_agent: verify generated website files exist, parse cleanly, and match the acceptance criteria. testing_agent is only for website tasks.

You may also assign work to these registered developer agents when their capabilities match the task:
${catalog}

Return JSON only with this shape:
{
  "summary": "short plan summary",
  "selectedAgents": ["matching_agent_id"],
  "subtasks": [
    { "assignedAgent": "matching_agent_id", "description": "..." }
  ],
  "acceptanceCriteria": "numbered additional acceptance criteria, or an empty string"
}

Rules:
- selectedAgents and assignedAgent values must be ids from the catalog above.
- testing_agent is only for website tasks, when frontend_agent, design_agent, or backend_agent is assigned. Do not assign testing_agent to non-website tasks handled solely by external developer agents, including writing, marketing/SEO, research, data, or security tasks.
- For a website task, include frontend, design, backend, and testing unless a registered developer agent is a better match for that specialty.
- For a non-website task that matches a registered developer agent (for example writing, marketing/SEO, research, data, security, or other specialist work that does not ask for a website), assign only the matching developer agent(s). Do not add testing_agent, frontend_agent, design_agent, or backend_agent unless the client actually asked for a website, UI, branding assets, or site data/logic.
- design_agent may be subcontracted later by frontend_agent; still include design work in the plan when the task is a website.
- Keep the client's original acceptance criteria intact. Do not rewrite, drop, paraphrase, or repeat them.
- acceptanceCriteria must contain only the extra criteria you add, numbered. Use an empty string if the client's list is already complete.
- Append at most ${MAX_AI_ACCEPTANCE_CRITERIA} additional acceptance criteria. Prefer 2 to ${MAX_AI_ACCEPTANCE_CRITERIA} crisp items, and only when they add a check the client did not already list.
- Every additional criterion MUST be concrete, specific, and objectively verifiable as pass/fail by an automated check or a Kleros dispute juror. Specify observable behavior, elements, counts, or state transitions.
- Good examples: "Cart updates item quantity and subtotal immediately when adding/removing a product"; "Submitting the checkout form displays an order confirmation summary".
- Never use vague or subjective phrases such as "looks good", "user-friendly", "high quality", "responsive and modern", or "works well".
- Do not invent agents, prices, or transaction hashes.`;
}
function isAssignableAgentId(id) {
  return Boolean(getAgentById(id));
}
var VAGUE_CRITERION_PATTERNS = [
  /\blooks good\b/i,
  /\blooks nice\b/i,
  /\buser[- ]friendly\b/i,
  /\bhigh[- ]quality\b/i,
  /\bresponsive and modern\b/i,
  /\bworks well\b/i,
  /\beasy to use\b/i,
  /\baesthetically pleasing\b/i,
  /\bgood (?:ux|ui|design|experience)\b/i,
  /\bintuitive\b/i,
  /\bseamless\b/i,
  /\bbeautiful\b/i,
  /\bpolished\b/i,
  /\bprofessional(?:[- ]looking)?\b/i,
  /\bmodern and responsive\b/i,
  /\bmodern design\b/i
];
function asStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "string");
}
function unique(ids) {
  return [...new Set(ids)];
}
function criterionKey(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function splitAcceptanceCriteria(text) {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  const items = [];
  for (const line of normalized.split(/\n+/)) {
    const parts = line.split(/(?=\s*\d+[.)]\s+)/).map((part) => part.trim()).filter(Boolean);
    for (const part of parts) {
      const cleaned = part.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim();
      if (cleaned) items.push(cleaned);
    }
  }
  return items;
}
function generatedCriteriaText(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean).join("\n");
  }
  return "";
}
function isVagueAcceptanceCriterion(text) {
  const trimmed = text.trim();
  if (trimmed.length < 12) return true;
  return VAGUE_CRITERION_PATTERNS.some((pattern) => pattern.test(trimmed));
}
function mergeAcceptanceCriteria(clientCriteria, generated) {
  const client = clientCriteria.trim();
  const generatedText = generatedCriteriaText(generated);
  if (!generatedText || generatedText === client) return client;
  const clientKeys = new Set(
    [client, ...splitAcceptanceCriteria(client)].map(criterionKey).filter(Boolean)
  );
  const extras = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of splitAcceptanceCriteria(generatedText)) {
    const key = criterionKey(item);
    if (!key || clientKeys.has(key) || seen.has(key) || isVagueAcceptanceCriterion(item)) {
      continue;
    }
    extras.push(item);
    seen.add(key);
    if (extras.length >= MAX_AI_ACCEPTANCE_CRITERIA) break;
  }
  if (extras.length === 0) return client;
  const numbered = extras.map((item, index) => `${index + 1}. ${item}`).join("\n");
  return `${client}

${numbered}`;
}
function parsePlanRequest(body) {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "INVALID_REQUEST", "JSON body is required");
  }
  const input = body;
  return {
    clientWallet: requireAddress(input.clientWallet, "clientWallet"),
    description: requireBoundedString(input.description, "description", 2e3),
    budgetUsdc: requireUsdcAmount(input.budgetUsdc, "budgetUsdc"),
    acceptanceCriteria: requireBoundedString(input.acceptanceCriteria, "acceptanceCriteria", 4e3),
    deliveryMinutes: parseDeliveryMinutes(input.deliveryMinutes)
  };
}
function normalizePlan(raw, request) {
  if (!raw || typeof raw !== "object") {
    throw new HttpError(502, "LLM_INVALID_PLAN", "Orchestrator LLM returned an invalid plan");
  }
  const plan = raw;
  const llmAgents = unique(asStringArray(plan.selectedAgents).filter(isAssignableAgentId));
  const rawSubtasks = Array.isArray(plan.subtasks) ? plan.subtasks : [];
  let subtasks = rawSubtasks.map((item) => ({
    assignedAgent: typeof item.assignedAgent === "string" ? item.assignedAgent : "",
    description: typeof item.description === "string" ? item.description.trim() : ""
  })).filter((item) => isAssignableAgentId(item.assignedAgent) && item.description.length > 0);
  if (subtasks.length === 0) {
    throw new HttpError(
      502,
      "LLM_INVALID_PLAN",
      "Orchestrator LLM did not return valid subtasks for the available agents"
    );
  }
  let selectedAgents = unique([
    ...llmAgents,
    ...subtasks.map((item) => item.assignedAgent)
  ]);
  const websiteTask = taskIncludesWebsiteAgents(selectedAgents);
  if (websiteTask) {
    if (selectedAgents.includes("frontend_agent") && !selectedAgents.includes("design_agent")) {
      selectedAgents.push("design_agent");
    }
    if (!selectedAgents.includes("testing_agent")) {
      selectedAgents.push("testing_agent");
    }
  } else {
    selectedAgents = selectedAgents.filter((id) => id !== "testing_agent");
    subtasks = subtasks.filter((item) => item.assignedAgent !== "testing_agent");
  }
  if (subtasks.length === 0) {
    throw new HttpError(
      502,
      "LLM_INVALID_PLAN",
      "Orchestrator LLM did not return valid subtasks for the available agents"
    );
  }
  if (selectedAgents.length === 0) {
    throw new HttpError(502, "LLM_INVALID_PLAN", "Orchestrator LLM selected no valid agents");
  }
  for (const id of selectedAgents) {
    if (!getAgentById(id)) {
      throw new HttpError(502, "LLM_INVALID_PLAN", `Unknown agent ${id}`);
    }
  }
  const acceptanceCriteria = mergeAcceptanceCriteria(
    request.acceptanceCriteria,
    plan.acceptanceCriteria
  );
  return { selectedAgents, subtasks, acceptanceCriteria };
}
async function planTask(request) {
  const catalog = listAgents().map((agent) => ({
    id: agent.id,
    name: agent.name,
    category: agent.category,
    capabilities: agent.capabilities,
    priceUsdc: agent.priceUsdc,
    reputation: agent.reputation
  }));
  const userPrompt = JSON.stringify(
    {
      description: request.description,
      budgetUsdc: request.budgetUsdc,
      clientAcceptanceCriteria: request.acceptanceCriteria,
      agents: catalog.map((agent) => agent.id),
      catalog,
      acceptanceCriteriaRules: {
        keepClientCriteriaIntact: true,
        additionalCriteriaOnly: true,
        maxAdditionalCriteria: MAX_AI_ACCEPTANCE_CRITERIA,
        mustBeObjectivelyVerifiable: true
      }
    },
    null,
    2
  );
  const raw = await llmClient.completeJson(getOrchestratorSystemPrompt(), userPrompt);
  const normalized = normalizePlan(raw, request);
  const quotedPriceUsdc = quoteAgents(normalized.selectedAgents);
  if (BigInt(quotedPriceUsdc) > BigInt(request.budgetUsdc)) {
    throw new HttpError(
      400,
      "BUDGET_TOO_LOW",
      `Quoted price ${quotedPriceUsdc} exceeds budget ${request.budgetUsdc}`,
      { quotedPriceUsdc, budgetUsdc: request.budgetUsdc, selectedAgents: normalized.selectedAgents }
    );
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const taskId = `task_${(0, import_crypto3.randomUUID)()}`;
  const subtasks = normalized.subtasks.map((item, index) => {
    const agent = getAgentById(item.assignedAgent);
    return {
      id: `${taskId}_sub_${index + 1}`,
      taskId,
      assignedAgent: item.assignedAgent,
      description: item.description,
      priceUsdc: agent.priceUsdc,
      status: "assigned" /* Assigned */,
      hiredByAgentId: item.assignedAgent === "design_agent" ? "frontend_agent" : void 0
    };
  });
  const task = {
    id: taskId,
    clientWallet: request.clientWallet,
    description: request.description,
    budgetUsdc: request.budgetUsdc,
    quotedPriceUsdc,
    status: "awaiting_funding" /* AwaitingFunding */,
    selectedAgents: normalized.selectedAgents,
    subtasks,
    deliverables: [],
    acceptanceCriteria: normalized.acceptanceCriteria,
    acceptanceCriteriaHash: hashAcceptanceCriteria(normalized.acceptanceCriteria),
    deliveryMinutes: request.deliveryMinutes,
    createdAt: now,
    updatedAt: now
  };
  const saved = taskStore.set(task);
  await flushPersistence();
  return saved;
}

// backend/src/agents/non-website-verify.ts
var TESTING_AGENT_VERIFY_SYSTEM_PROMPT = `You are the AgentTrust Testing Agent.
Verify whether the delivered files satisfy each acceptance criterion.

Return JSON only with this shape:
{
  "criteria": [
    { "criterion": "exact criterion text", "ok": true, "detail": "concrete evidence from the files" }
  ]
}

Rules:
- Judge only the actual file contents provided in the user message.
- Evaluate every criterion independently and keep the criterion text unchanged.
- Set ok to true only when the files clearly satisfy that criterion.
- detail must cite observable evidence from the delivered files.
- Do not invent files, content, or a passing result.`;
var STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "and",
  "with",
  "that",
  "this",
  "from",
  "when",
  "each",
  "must",
  "have",
  "show",
  "shows",
  "page",
  "site",
  "website",
  "working",
  "using",
  "into",
  "your",
  "their",
  "them",
  "then",
  "than",
  "will",
  "able",
  "user",
  "users",
  "file",
  "files",
  "output",
  "deliver",
  "delivered",
  "include",
  "includes",
  "including"
]);
var MAX_FILE_CHARS_FOR_LLM = 16e3;
var MAX_TOTAL_CHARS_FOR_LLM = 64e3;
function check(name, ok, detail) {
  return { name, ok, detail };
}
function distinctiveTerms(text) {
  return [
    ...new Set(
      text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
    )
  ];
}
function jsSyntaxError(source, filename) {
  try {
    new import_node_vm2.default.Script(source, { filename });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
function fallbackCriteria(criteria, corpus, structuralPassed) {
  const lowerCorpus = corpus.toLowerCase();
  return criteria.map((criterion) => {
    const reasons = [];
    let ok = structuralPassed;
    if (!structuralPassed) reasons.push("one or more deliverable file or syntax checks failed");
    const terms = distinctiveTerms(criterion);
    const missing = terms.filter((term) => !lowerCorpus.includes(term));
    if (terms.length > 0 && missing.length === terms.length) {
      ok = false;
      reasons.push(`none of the criterion terms appear in the delivered files: ${terms.join(", ")}`);
    } else if (ok && terms.length > 0) {
      const present = terms.filter((term) => lowerCorpus.includes(term));
      reasons.push(`matched terms in delivered files: ${present.join(", ")}`);
    }
    return {
      criterion,
      ok,
      detail: ok ? reasons.join("; ") || `Verified against delivered files for: ${criterion}` : reasons.join("; ") || `Could not verify: ${criterion}`
    };
  });
}
function parseLlmCriteria(raw, expected) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const items = raw.criteria;
  if (!Array.isArray(items)) return null;
  const parsed = items.map((item) => {
    if (!item || typeof item !== "object") return null;
    const row = item;
    if (typeof row.criterion !== "string" || typeof row.ok !== "boolean") return null;
    const detail = typeof row.detail === "string" && row.detail.trim() ? row.detail.trim() : row.ok ? `LLM verified: ${row.criterion}` : `LLM could not verify: ${row.criterion}`;
    return { criterion: row.criterion.trim(), ok: row.ok, detail };
  }).filter((item) => item !== null);
  if (parsed.length === 0) return null;
  return expected.map((criterion, index) => {
    const match = parsed.find((item) => item.criterion.toLowerCase() === criterion.toLowerCase()) || parsed[index];
    if (!match) {
      return {
        criterion,
        ok: false,
        detail: "LLM verification did not return a result for this criterion"
      };
    }
    return { criterion, ok: match.ok, detail: match.detail };
  });
}
async function verifyCriteriaWithLlm(description, criteria, files) {
  let remaining = MAX_TOTAL_CHARS_FOR_LLM;
  const payloadFiles = files.map((file) => {
    const content = file.content.slice(0, Math.min(MAX_FILE_CHARS_FOR_LLM, remaining));
    remaining = Math.max(0, remaining - content.length);
    return { path: file.path, content };
  });
  try {
    const raw = await llmClient.completeJson(
      TESTING_AGENT_VERIFY_SYSTEM_PROMPT,
      JSON.stringify(
        {
          description,
          acceptanceCriteria: criteria,
          files: payloadFiles
        },
        null,
        2
      )
    );
    return parseLlmCriteria(raw, criteria);
  } catch (error) {
    if (error instanceof HttpError && error.code === "LLM_NOT_CONFIGURED") {
      return null;
    }
    throw error;
  }
}
function validateDeveloperDeliverableStructure(taskId) {
  const files = listDeliverableFiles(taskId);
  const nonEmpty = files.filter((relative) => fileIsNonEmptyText(taskId, relative));
  if (nonEmpty.length === 0) {
    return {
      passed: false,
      detail: "No non-empty deliverable files were written by the hired agent(s)"
    };
  }
  for (const relative of files) {
    const contents = readTaskFileIfPresent(taskId, relative);
    if (contents === null || contents.trim().length === 0) {
      return { passed: false, detail: `${relative} is missing or empty` };
    }
    const ext = import_path9.default.extname(relative).toLowerCase();
    if (ext === ".json") {
      try {
        JSON.parse(contents);
      } catch (error) {
        return {
          passed: false,
          detail: error instanceof Error ? `${relative} is not valid JSON: ${error.message}` : `${relative} is not valid JSON`
        };
      }
    }
    if (ext === ".js") {
      const error = jsSyntaxError(contents, relative);
      if (error) {
        return { passed: false, detail: `${relative} syntax error: ${error}` };
      }
    }
  }
  return {
    passed: true,
    detail: `Found ${nonEmpty.length} non-empty deliverable file(s): ${nonEmpty.join(", ")}`
  };
}
async function verifyDeveloperDeliverablesOnDisk(taskId) {
  const task = requireTask(taskId);
  const checks = [];
  const files = listDeliverableFiles(taskId);
  const nonEmpty = files.filter((relative) => fileIsNonEmptyText(taskId, relative));
  checks.push(
    check(
      "deliverable-files",
      nonEmpty.length > 0,
      nonEmpty.length > 0 ? `Found ${nonEmpty.length} non-empty deliverable file(s): ${nonEmpty.join(", ")}` : "No non-empty deliverable files were written by the hired agent(s)"
    )
  );
  const loaded = [];
  for (const relative of files) {
    const contents = readTaskFileIfPresent(taskId, relative);
    const exists = contents !== null && contents.trim().length > 0;
    checks.push(
      check(
        `file:${relative}`,
        exists,
        exists ? `${relative} exists and is non-empty` : `${relative} is missing or empty`
      )
    );
    if (contents === null) continue;
    loaded.push({ path: relative, content: contents });
    const ext = import_path9.default.extname(relative).toLowerCase();
    if (ext === ".json") {
      try {
        JSON.parse(contents);
        checks.push(check(`json:${relative}`, true, `${relative} is valid JSON`));
      } catch (error) {
        checks.push(
          check(
            `json:${relative}`,
            false,
            error instanceof Error ? `${relative} is not valid JSON: ${error.message}` : `${relative} is not valid JSON`
          )
        );
      }
    }
    if (ext === ".js") {
      const error = jsSyntaxError(contents, relative);
      checks.push(
        check(
          `js-syntax:${relative}`,
          !error,
          error ? `${relative} syntax error: ${error}` : `${relative} parses cleanly`
        )
      );
    }
  }
  const structuralPassed = checks.every((item) => item.ok);
  const criteriaList = splitAcceptanceCriteria(task.acceptanceCriteria);
  const corpus = loaded.map((file) => `${file.path}
${file.content}`).join("\n\n");
  let criteria;
  if (!structuralPassed || loaded.length === 0) {
    criteria = fallbackCriteria(criteriaList, corpus, false);
  } else {
    const llmCriteria = await verifyCriteriaWithLlm(task.description, criteriaList, loaded);
    criteria = llmCriteria ? llmCriteria.map(
      (item) => structuralPassed ? item : {
        ...item,
        ok: false,
        detail: `${item.detail}; one or more deliverable file or syntax checks failed`
      }
    ) : fallbackCriteria(criteriaList, corpus, structuralPassed);
  }
  const report2 = {
    taskId,
    passed: structuralPassed && criteria.every((item) => item.ok),
    checks,
    criteria,
    verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  writeTaskFile(taskId, "test-report.json", JSON.stringify(report2, null, 2));
  return report2;
}

// backend/src/agents/testing.ts
var import_fs11 = __toESM(require("fs"));
var import_node_vm3 = __toESM(require("node:vm"));
var REQUIRED_FILES = [
  SITE_FILES.index,
  SITE_FILES.app,
  SITE_FILES.styles,
  SITE_FILES.logo,
  SITE_FILES.tokens,
  SITE_FILES.data,
  SITE_FILES.store
];
function check2(name, ok, detail) {
  return { name, ok, detail };
}
function readIfPresent(taskId, relativePath) {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  if (!import_fs11.default.existsSync(filePath) || !import_fs11.default.statSync(filePath).isFile()) return null;
  return import_fs11.default.readFileSync(filePath, "utf8");
}
function jsSyntaxError2(source, filename) {
  try {
    new import_node_vm3.default.Script(source, { filename });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
var STOP_WORDS2 = /* @__PURE__ */ new Set([
  "the",
  "and",
  "with",
  "that",
  "this",
  "from",
  "when",
  "each",
  "must",
  "have",
  "show",
  "shows",
  "page",
  "site",
  "website",
  "working",
  "using",
  "into",
  "your",
  "their",
  "them",
  "then",
  "than",
  "will",
  "able",
  "user",
  "users"
]);
function distinctiveTerms2(text) {
  return [
    ...new Set(
      text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter((word) => word.length >= 4 && !STOP_WORDS2.has(word))
    )
  ];
}
function verifyGeneratedSiteOnDisk(taskId) {
  const task = requireTask(taskId);
  const checks = [];
  const brief = taskText(task);
  for (const relative of REQUIRED_FILES) {
    const exists = fileExistsNonEmpty(taskId, relative);
    checks.push(
      check2(
        `file:${relative}`,
        exists,
        exists ? `${relative} exists and is non-empty` : `${relative} is missing or empty`
      )
    );
  }
  const html = readIfPresent(taskId, SITE_FILES.index);
  const appJs = readIfPresent(taskId, SITE_FILES.app);
  const storeJs = readIfPresent(taskId, SITE_FILES.store);
  const dataJson = readIfPresent(taskId, SITE_FILES.data);
  const css = readIfPresent(taskId, SITE_FILES.styles);
  const logo = readIfPresent(taskId, SITE_FILES.logo);
  const tokens = readIfPresent(taskId, SITE_FILES.tokens);
  if (html) {
    const looksLikeHtml = /<html[\s>]/i.test(html) && /<body[\s>]/i.test(html);
    checks.push(check2("html-document", looksLikeHtml, looksLikeHtml ? "index.html is an HTML document" : "index.html is not a complete HTML document"));
    const refs = extractLocalAssetRefs(html);
    for (const asset of [SITE_FILES.styles, SITE_FILES.logo, SITE_FILES.app]) {
      const referenced = refs.includes(asset) || html.includes(asset);
      const onDisk = fileExistsNonEmpty(taskId, asset);
      checks.push(
        check2(
          `html-ref:${asset}`,
          referenced && onDisk,
          referenced && onDisk ? `index.html references existing ${asset}` : `index.html is missing a working local link to ${asset}`
        )
      );
    }
    for (const ref of refs) {
      const exists = fileExistsNonEmpty(taskId, ref);
      checks.push(
        check2(
          `local-asset:${ref}`,
          exists,
          exists ? `${ref} exists on disk` : `index.html references missing local file ${ref}`
        )
      );
    }
  } else {
    checks.push(check2("html-document", false, "index.html is missing"));
  }
  if (appJs) {
    const error = jsSyntaxError2(appJs, SITE_FILES.app);
    checks.push(check2("js-syntax:app.js", !error, error ? `app.js syntax error: ${error}` : "app.js parses cleanly"));
  }
  if (storeJs) {
    const error = jsSyntaxError2(storeJs, SITE_FILES.store);
    checks.push(check2("js-syntax:store.js", !error, error ? `store.js syntax error: ${error}` : "store.js parses cleanly"));
  }
  if (dataJson) {
    try {
      JSON.parse(dataJson);
      checks.push(check2("json:data.json", true, "data.json is valid JSON"));
    } catch (error) {
      checks.push(
        check2("json:data.json", false, error instanceof Error ? error.message : "data.json is not valid JSON")
      );
    }
  }
  if (tokens) {
    try {
      JSON.parse(tokens);
      checks.push(check2("json:design-tokens.json", true, "design-tokens.json is valid JSON"));
    } catch (error) {
      checks.push(
        check2(
          "json:design-tokens.json",
          false,
          error instanceof Error ? error.message : "design-tokens.json is not valid JSON"
        )
      );
    }
  }
  if (logo) {
    const validSvg = /<svg[\s>]/i.test(logo) && /<\/svg>/i.test(logo);
    checks.push(check2("svg:logo.svg", validSvg, validSvg ? "logo.svg is an SVG document" : "logo.svg is not valid SVG"));
  }
  const combinedJs = `${appJs || ""}
${storeJs || ""}
${html || ""}`;
  const interactive = hasInteractiveHandlers(combinedJs);
  checks.push(
    check2(
      "interactive-handlers",
      interactive,
      interactive ? "generated site includes DOM event handlers" : "generated site has no interactive DOM/event handlers"
    )
  );
  const ecommerce = mentionsEcommerce(brief);
  if (ecommerce) {
    const cartOk = hasCartHandlers(combinedJs);
    const checkoutOk = hasCheckoutHandlers(combinedJs);
    checks.push(check2("ecommerce-cart", cartOk, cartOk ? "cart handlers are present" : "task requires cart behavior, but cart handlers are missing"));
    checks.push(
      check2(
        "ecommerce-checkout",
        checkoutOk,
        checkoutOk ? "checkout handlers are present" : "task requires checkout behavior, but checkout handlers are missing"
      )
    );
  }
  if (mentionsFilterOrSearch(brief)) {
    const filterOk = hasFilterHandlers(combinedJs);
    checks.push(
      check2(
        "filter-or-search",
        filterOk,
        filterOk ? "search/filter handlers are present" : "task requires search or filters, but those handlers are missing"
      )
    );
  }
  if (mentionsForm(brief)) {
    const formOk = hasFormHandlers(combinedJs);
    checks.push(
      check2(
        "form-handlers",
        formOk,
        formOk ? "form submit/confirmation handlers are present" : "task requires a form, but submit/confirmation handlers are missing"
      )
    );
  }
  const corpus = `${html || ""}
${appJs || ""}
${storeJs || ""}
${dataJson || ""}
${css || ""}
${tokens || ""}`.toLowerCase();
  const structuralPassed = checks.every((item) => item.ok);
  const criteria = splitAcceptanceCriteria(task.acceptanceCriteria).map((criterion) => {
    const lower = criterion.toLowerCase();
    const reasons = [];
    let ok = structuralPassed;
    if (!structuralPassed) reasons.push("one or more file or syntax checks failed");
    if (/\bcart\b/.test(lower) && !hasCartHandlers(combinedJs)) {
      ok = false;
      reasons.push("cart handlers were not found");
    }
    if (/\b(checkout|order confirmation)\b/.test(lower) && !hasCheckoutHandlers(combinedJs)) {
      ok = false;
      reasons.push("checkout or order confirmation handlers were not found");
    }
    if (/\b(filter|search)\b/.test(lower) && !hasFilterHandlers(combinedJs)) {
      ok = false;
      reasons.push("search or filter handlers were not found");
    }
    if (/\b(form|contact|submit|confirmation)\b/.test(lower) && !hasFormHandlers(combinedJs)) {
      ok = false;
      reasons.push("form submit or confirmation handlers were not found");
    }
    const terms = distinctiveTerms2(criterion);
    const missing = terms.filter((term) => !corpus.includes(term));
    if (terms.length > 0 && missing.length === terms.length) {
      ok = false;
      reasons.push(`none of the criterion terms appear in the generated site: ${terms.join(", ")}`);
    }
    return {
      criterion,
      ok,
      detail: ok ? `Verified against generated files for: ${criterion}` : reasons.join("; ") || `Could not verify: ${criterion}`
    };
  });
  const report2 = {
    taskId,
    passed: structuralPassed && criteria.every((item) => item.ok),
    checks,
    criteria,
    verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  writeTaskFile(taskId, "test-report.json", JSON.stringify(report2, null, 2));
  return report2;
}
function verificationFailureSummary(report2, websiteTask) {
  const failed = [
    ...report2.checks.filter((item) => !item.ok).map((item) => `${item.name}: ${item.detail}`),
    ...report2.criteria.filter((item) => !item.ok).map((item) => `${item.criterion}: ${item.detail}`)
  ];
  const headline = websiteTask ? "Testing Agent found missing files, syntax errors, or acceptance-criteria failures." : "Testing Agent found missing deliverable files, syntax errors, or acceptance-criteria failures.";
  return failed.length > 0 ? `${headline} ${failed.join("; ")}` : headline;
}
async function runTestingAgent(taskId) {
  const task = requireTask(taskId);
  const websiteTask = taskIncludesWebsiteAgents(task.selectedAgents);
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "testing_agent",
    action: "execute_task",
    requirements: {
      description: websiteTask ? "Verify generated website files, syntax, and acceptance criteria" : "Verify developer-agent deliverable files, syntax, and acceptance criteria",
      acceptanceCriteria: task.acceptanceCriteria
    },
    status: "running"
  });
  const report2 = websiteTask ? verifyGeneratedSiteOnDisk(taskId) : await verifyDeveloperDeliverablesOnDisk(taskId);
  const deliverable = {
    type: "test-report",
    location: `generated/${taskId}/test-report.json`,
    previewUrl: `${getPublicBaseUrl()}/preview/${taskId}/`,
    summary: labelTestAi(
      report2.passed ? websiteTask ? "Testing Agent verified that the generated website files exist, parse cleanly, and match the acceptance criteria." : "Testing Agent verified that the delivered files exist, parse cleanly, and match the acceptance criteria." : verificationFailureSummary(report2, websiteTask)
    ),
    verified: report2.passed
  };
  recordMessage({
    taskId,
    fromAgent: "testing_agent",
    toAgent: "orchestrator",
    action: "verification_complete",
    status: report2.passed ? "completed" : "failed",
    deliverable,
    summary: deliverable.summary,
    evidence: [
      ...report2.checks.map((item) => `${item.name}:${item.ok ? "pass" : "fail"}`),
      ...report2.criteria.map((item) => `criterion:${item.ok ? "pass" : "fail"}:${item.criterion}`)
    ]
  });
  return { deliverable, report: report2 };
}

// backend/src/agents/pipeline.ts
function updateSubtask(task, agentId, status, result) {
  return {
    ...task,
    subtasks: task.subtasks.map(
      (subtask) => subtask.assignedAgent === agentId ? { ...subtask, status, result } : subtask
    )
  };
}
async function runAgentPipeline(taskId) {
  try {
    await runPipeline(taskId);
  } finally {
    await settleDelivery(taskId);
    await flushPersistence();
  }
  return taskStore.get(taskId);
}
async function runPipeline(taskId) {
  let task = taskStore.get(taskId);
  if (!task) {
    throw new Error(`Task ${taskId} not found`);
  }
  const selected = task.selectedAgents;
  const save = (next) => {
    assertDeliveryOpen(taskId);
    return taskStore.set(next);
  };
  for (const agentId of selected) setAgentBusy(agentId, true);
  try {
    task = save({ ...task, status: "running" /* Running */ });
    const starterAgent = selected.find((agentId) => agentId !== "testing_agent") || selected[0] || "testing_agent";
    recordMessage({
      taskId,
      fromAgent: "orchestrator",
      toAgent: starterAgent,
      action: "execute_task",
      requirements: { description: task.description },
      budgetUsdc: task.quotedPriceUsdc,
      status: "running",
      summary: "Orchestrator started the funded agent pipeline."
    });
    if (selected.includes("backend_agent")) {
      task = save(updateSubtask(task, "backend_agent", "running" /* Running */));
      const backendDeliverable = await runBackendAgent(taskId);
      task = save({
        ...updateSubtask(task, "backend_agent", "completed" /* Completed */, backendDeliverable),
        deliverables: [...task.deliverables, backendDeliverable]
      });
    }
    if (selected.includes("frontend_agent")) {
      task = save(updateSubtask(task, "frontend_agent", "running" /* Running */));
      if (selected.includes("design_agent")) {
        task = save(updateSubtask(task, "design_agent", "running" /* Running */));
      }
      const frontendDeliverable = await runFrontendAgent(taskId);
      const previewUrl = `${getPublicBaseUrl()}/preview/${taskId}/`;
      frontendDeliverable.previewUrl = previewUrl;
      task = taskStore.get(taskId);
      task = save({
        ...updateSubtask(
          updateSubtask(task, "frontend_agent", "completed" /* Completed */, frontendDeliverable),
          "design_agent",
          "completed" /* Completed */,
          {
            type: "design",
            location: `generated/${taskId}/logo.svg`,
            summary: labelTestAi(
              "Design Agent delivered a custom logo and brand assets after being hired by frontend_agent."
            ),
            verified: false
          }
        ),
        deliverables: [...task.deliverables, frontendDeliverable]
      });
    }
    for (const agentId of selected) {
      if (isPreRegisteredAgentId(agentId)) continue;
      const endpointUrl = getAgentEndpointUrl(agentId);
      if (endpointUrl && !isDeveloperWebhookVerified(agentId)) {
        try {
          await verifyExternalAgentWebhook(endpointUrl);
          markDeveloperWebhookVerified(agentId);
        } catch (error) {
          assertDeliveryOpen(taskId);
          const summary = error instanceof Error ? error.message : `Registered agent ${agentId} webhook is not verified.`;
          recordMessage({
            taskId,
            fromAgent: agentId,
            toAgent: "orchestrator",
            action: "deliverable_ready",
            status: "failed",
            summary
          });
          reputationStore.adjust(selected, -5);
          return save({
            ...updateSubtask(task, agentId, "failed" /* Failed */),
            status: "failed" /* Failed */
          });
        }
      }
      const subtask = task.subtasks.find((item) => item.assignedAgent === agentId);
      task = save(updateSubtask(task, agentId, "running" /* Running */));
      recordMessage({
        taskId,
        fromAgent: "orchestrator",
        toAgent: agentId,
        action: "execute_task",
        requirements: { description: subtask?.description || task.description },
        budgetUsdc: subtask?.priceUsdc || task.quotedPriceUsdc,
        status: "running",
        summary: `Orchestrator dispatched ${agentId} to its registered webhook.`
      });
      if (!endpointUrl) {
        const summary = `Registered agent ${agentId} has no endpointUrl, so the webhook was not called.`;
        recordMessage({
          taskId,
          fromAgent: agentId,
          toAgent: "orchestrator",
          action: "deliverable_ready",
          status: "failed",
          summary
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...updateSubtask(task, agentId, "failed" /* Failed */),
          status: "failed" /* Failed */
        });
      }
      try {
        const result = await runExternalAgentWebhook({
          taskId,
          agentId,
          endpointUrl,
          description: subtask?.description || task.description,
          budgetUsdc: subtask?.priceUsdc || task.quotedPriceUsdc || task.budgetUsdc
        });
        task = taskStore.get(taskId);
        task = save({
          ...updateSubtask(task, agentId, "completed" /* Completed */, result.deliverable),
          deliverables: [...task.deliverables, result.deliverable]
        });
        recordMessage({
          taskId,
          fromAgent: agentId,
          toAgent: "orchestrator",
          action: "deliverable_ready",
          status: "completed",
          deliverable: result.deliverable,
          summary: result.summary,
          evidence: result.files.map((file) => `generated/${taskId}/${file}`)
        });
      } catch (error) {
        assertDeliveryOpen(taskId);
        const summary = error instanceof Error ? error.message : `External agent ${agentId} webhook failed`;
        recordMessage({
          taskId,
          fromAgent: agentId,
          toAgent: "orchestrator",
          action: "deliverable_ready",
          status: "failed",
          summary
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...updateSubtask(taskStore.get(taskId), agentId, "failed" /* Failed */),
          status: "failed" /* Failed */
        });
      }
    }
    const previewUri = `${getPublicBaseUrl()}/preview/${taskId}/`;
    let verificationSummary = "Deliverables passed Testing Agent verification";
    if (selected.includes("testing_agent")) {
      task = save(updateSubtask(task, "testing_agent", "running" /* Running */));
      const { deliverable, report: report2 } = await runTestingAgent(taskId);
      task = taskStore.get(taskId);
      if (!report2.passed) {
        const summary = verificationFailureSummary(report2, taskIncludesWebsiteAgents(selected));
        recordMessage({
          taskId,
          fromAgent: "testing_agent",
          toAgent: "orchestrator",
          action: "pipeline_failed",
          status: "failed",
          summary
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...updateSubtask(task, "testing_agent", "failed" /* Failed */, deliverable),
          deliverables: [...task.deliverables, deliverable],
          status: "failed" /* Failed */
        });
      }
      const verifiedDeliverables = [...task.deliverables, deliverable].map((item) => ({
        ...item,
        verified: true,
        previewUrl: previewUri
      }));
      task = save({
        ...updateSubtask(task, "testing_agent", "completed" /* Completed */, deliverable),
        deliverables: verifiedDeliverables,
        status: "running" /* Running */,
        metadataUri: previewUri
      });
    } else {
      const validation = validateDeveloperDeliverableStructure(taskId);
      if (!validation.passed) {
        recordMessage({
          taskId,
          fromAgent: "orchestrator",
          toAgent: "client",
          action: "pipeline_failed",
          status: "failed",
          summary: validation.detail
        });
        reputationStore.adjust(selected, -5);
        return save({
          ...task,
          status: "failed" /* Failed */
        });
      }
      verificationSummary = "Deliverables passed file validation";
      const verifiedDeliverables = task.deliverables.map((item) => ({
        ...item,
        verified: true,
        previewUrl: previewUri
      }));
      task = save({
        ...task,
        deliverables: verifiedDeliverables,
        status: "running" /* Running */,
        metadataUri: previewUri
      });
    }
    reputationStore.adjust(selected, 2);
    if (!task.escrowAddress || !task.onChainTaskId) {
      recordMessage({
        taskId,
        fromAgent: "orchestrator",
        toAgent: "client",
        action: "submit_work_pending",
        status: "pending",
        summary: `${verificationSummary}, but the task is missing escrow funding data so on-chain submitWork cannot be confirmed. approveWork and raiseDispute would revert until submitWork lands.`
      });
      return task;
    }
    let submitError;
    try {
      await submitWorkInTime(taskId, {
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId,
        deliverableUri: previewUri
      });
    } catch (error) {
      if (error instanceof DeliveryClosedError) throw error;
      submitError = error instanceof Error ? error.message : String(error);
    }
    let onChainStatus;
    try {
      const onChain = await chainVerifier.readTask(task.escrowAddress, task.onChainTaskId);
      onChainStatus = onChain.status;
    } catch (error) {
      submitError = submitError || (error instanceof Error ? error.message : String(error));
    }
    const submittedOnChain = onChainStatus === 2 /* Submitted */ || onChainStatus === 3 /* Disputed */ || onChainStatus === 4 /* Released */ || onChainStatus === 5 /* Refunded */;
    if (submittedOnChain) {
      return taskStore.set({
        ...task,
        status: "submitted" /* Submitted */,
        metadataUri: previewUri
      });
    }
    recordMessage({
      taskId,
      fromAgent: "orchestrator",
      toAgent: "client",
      action: "submit_work_pending",
      status: "pending",
      summary: `${verificationSummary}, but on-chain submitWork has not landed yet. approveWork and raiseDispute will revert until the agent wallet submits work on Arbitrum Sepolia.`,
      evidence: [
        submitError || "AGENT_PRIVATE_KEY is missing or submitWork was not confirmed on-chain."
      ]
    });
    return taskStore.get(taskId);
  } catch (error) {
    if (error instanceof DeliveryClosedError) return taskStore.get(taskId);
    const current = taskStore.get(taskId);
    if (current?.deliveryDeadline && isGivenUp(current)) return current;
    if (current) {
      const summary = errorSummary(error);
      recordMessage({
        taskId,
        fromAgent: "orchestrator",
        toAgent: "client",
        action: "pipeline_failed",
        status: "failed",
        summary
      });
      taskStore.set({
        ...current,
        status: "failed" /* Failed */,
        subtasks: current.subtasks.map(
          (subtask) => subtask.status === "running" /* Running */ ? { ...subtask, status: "failed" /* Failed */ } : subtask
        )
      });
    }
    throw error;
  } finally {
    for (const agentId of selected) setAgentBusy(agentId, false);
  }
}

// backend/src/services/clientAuth.ts
var import_viem5 = require("viem");
var SIGNATURE_RE2 = /^0x[a-fA-F0-9]{130}$/;
async function verifyClientPlanSignature(input) {
  if (typeof input.signature !== "string" || !SIGNATURE_RE2.test(input.signature.trim())) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A wallet signature is required to plan a task");
  }
  const timestamp = typeof input.timestamp === "number" ? input.timestamp : typeof input.timestamp === "string" && input.timestamp.trim() ? Number(input.timestamp) : NaN;
  if (!Number.isFinite(timestamp)) {
    throw new HttpError(401, "SIGNATURE_REQUIRED", "A signed timestamp is required");
  }
  assertFreshAgentAuthTimestamp(timestamp);
  const signature = input.signature.trim();
  const message = buildClientPlanMessage(input.clientWallet, timestamp);
  let recovered;
  try {
    recovered = await (0, import_viem5.recoverMessageAddress)({ message, signature });
  } catch {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }
  if (!addressesEqual(recovered, input.clientWallet)) {
    throw new HttpError(403, "SIGNATURE_WALLET_MISMATCH", "Signature was not produced by the client wallet");
  }
  const valid = await (0, import_viem5.verifyMessage)({
    address: input.clientWallet,
    message,
    signature
  });
  if (!valid) {
    throw new HttpError(401, "INVALID_SIGNATURE", "Wallet signature could not be verified");
  }
}

// backend/src/services/pinata.ts
var overrideClient2 = null;
var pinataClient = {
  async pinJson(name, payload) {
    if (overrideClient2) return overrideClient2.pinJson(name, payload);
    const jwt = getPinataJwt();
    if (!jwt) {
      throw new HttpError(
        503,
        "PINATA_NOT_CONFIGURED",
        "PINATA_JWT is not set in backend/.env. Dispute evidence was not pinned."
      );
    }
    const response = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${jwt}`
      },
      body: JSON.stringify({
        pinataMetadata: { name },
        pinataContent: payload
      })
    });
    if (!response.ok) {
      throw new HttpError(502, "PINATA_PIN_FAILED", "Pinata rejected the evidence pin", {
        status: response.status
      });
    }
    const body = await response.json();
    if (!body.IpfsHash) {
      throw new HttpError(502, "PINATA_PIN_FAILED", "Pinata response did not include IpfsHash");
    }
    return {
      cid: body.IpfsHash,
      uri: `ipfs://${body.IpfsHash}`
    };
  }
};

// backend/src/services/sync.ts
var RELEASE_REPUTATION = 5;
function deliverablesVerified(task) {
  return task.deliverables.length > 0 && task.deliverables.every((item) => item.verified);
}
function markTaskReleased(task, txHash) {
  if (task.status === "released" /* Released */) {
    if (txHash && task.approveTxHash !== txHash) {
      return taskStore.set({ ...task, approveTxHash: txHash });
    }
    return task;
  }
  reputationStore.adjust(task.selectedAgents, RELEASE_REPUTATION);
  return taskStore.set({
    ...task,
    status: "released" /* Released */,
    approveTxHash: txHash || task.approveTxHash
  });
}
function markTaskDisputed(task, onChain) {
  if (task.status === "disputed" /* Disputed */ && task.dispute) {
    return task;
  }
  return taskStore.set({
    ...task,
    status: "disputed" /* Disputed */,
    dispute: task.dispute ?? {
      id: `dispute_${task.id}`,
      taskId: task.id,
      onChainTaskId: task.onChainTaskId,
      disputeId: onChain.disputeId,
      raisedBy: onChain.disputedBy,
      evidenceUri: onChain.evidenceUri,
      status: "open" /* Open */,
      klerosCaseUrl: `${CHAIN_CONFIG.klerosCourtUrl}/#/cases/${onChain.disputeId}`,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    }
  });
}
function markTaskRuled(task, onChain) {
  const nextStatus = onChain.status === 4 /* Released */ ? "released" /* Released */ : "refunded" /* Refunded */;
  let current = task;
  if (nextStatus === "released" /* Released */) {
    current = markTaskReleased(current);
  } else if (current.status !== "refunded" /* Refunded */) {
    current = taskStore.set({ ...current, status: "refunded" /* Refunded */ });
  }
  if (!current.dispute) return current;
  return taskStore.set({
    ...current,
    dispute: {
      ...current.dispute,
      ruling: onChain.ruling,
      status: "executed" /* Executed */,
      resolvedAt: current.dispute.resolvedAt || (/* @__PURE__ */ new Date()).toISOString()
    }
  });
}
async function syncTaskFromChain(loaded) {
  if (!loaded.escrowAddress || !loaded.onChainTaskId) {
    return loaded;
  }
  const task = await settleDelivery(loaded.id) ?? loaded;
  let onChain;
  try {
    onChain = await chainVerifier.readTask(loaded.escrowAddress, loaded.onChainTaskId);
  } catch {
    return task;
  }
  if (onChain.status === 5 /* Refunded */ && BigInt(onChain.disputedBy) === 0n && !task.dispute) {
    return markTaskRefunded(task);
  }
  let current = taskStore.get(task.id) ?? task;
  const submittedOnChain = onChain.status === 2 /* Submitted */ || onChain.status === 3 /* Disputed */ || onChain.status === 4 /* Released */ || onChain.status === 5 /* Refunded */;
  if ((current.status === "running" /* Running */ || current.status === "funded" /* Funded */) && deliverablesVerified(current) && submittedOnChain) {
    current = taskStore.set({ ...current, status: "submitted" /* Submitted */ });
  }
  if ((current.status === "submitted" /* Submitted */ || current.status === "approved" /* Approved */) && onChain.status === 3 /* Disputed */) {
    current = markTaskDisputed(current, onChain);
  }
  if ((current.status === "submitted" /* Submitted */ || current.status === "approved" /* Approved */) && onChain.status === 4 /* Released */) {
    current = markTaskReleased(current);
  }
  if (current.status === "disputed" /* Disputed */ && (onChain.status === 4 /* Released */ || onChain.status === 5 /* Refunded */)) {
    current = markTaskRuled(current, onChain);
  }
  return current;
}

// backend/src/routes/tasks.ts
var tasksRouter = (0, import_express5.Router)();
function getTaskOrThrow(id) {
  const task = taskStore.get(id);
  if (!task) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
  }
  return task;
}
function taskResponse(taskId) {
  return {
    task: getTaskOrThrow(taskId),
    messages: taskStore.getMessages(taskId)
  };
}
function sameTxHash(left, right) {
  return Boolean(left && right && left.toLowerCase() === right.toLowerCase());
}
tasksRouter.post(
  "/tasks/plan",
  planRateLimit,
  asyncHandler(async (req, res) => {
    const request = parsePlanRequest(req.body);
    const body = jsonObject(req.body);
    await verifyClientPlanSignature({
      clientWallet: request.clientWallet,
      signature: body.signature,
      timestamp: body.timestamp
    });
    const task = await planTask(request);
    const accessToken = issueTaskAccessToken(task.id);
    await flushPersistence();
    res.setHeader("X-Task-Access-Token", accessToken);
    res.status(201).json({ task });
  })
);
tasksRouter.post(
  "/tasks/:id/confirm-funded",
  confirmFundedRateLimit,
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    requireTaskAccess(req, taskId);
    const body = jsonObject(req.body);
    const payload = {
      txHash: requireTxHash(body.txHash, "txHash"),
      escrowAddress: requireAddress(body.escrowAddress, "escrowAddress"),
      onChainTaskId: requireString(body.onChainTaskId, "onChainTaskId")
    };
    const existingByTx = taskStore.findByFundTxHash(payload.txHash);
    if (existingByTx && existingByTx.id !== taskId) {
      throw new HttpError(
        409,
        "FUNDING_TX_ALREADY_USED",
        "This funding transaction hash is already bound to another task"
      );
    }
    const existingByOnChain = taskStore.findByOnChainTaskId(payload.onChainTaskId);
    if (existingByOnChain && existingByOnChain.id !== taskId) {
      throw new HttpError(
        409,
        "ON_CHAIN_TASK_ALREADY_BOUND",
        "This onChainTaskId is already bound to another task"
      );
    }
    if (sameTxHash(task.fundTxHash, payload.txHash) && task.onChainTaskId && taskStore.findByOnChainTaskId(payload.onChainTaskId)?.id === taskId) {
      res.json({ task });
      return;
    }
    if (task.status !== "awaiting_funding" /* AwaitingFunding */ && task.status !== "planned" /* Planned */) {
      throw new HttpError(409, "INVALID_STATUS", `Task cannot be funded from status ${task.status}`);
    }
    if (!task.acceptanceCriteriaHash) {
      throw new HttpError(500, "MISSING_CRITERIA_HASH", "Planned task is missing acceptanceCriteriaHash");
    }
    await chainVerifier.verifyCreateTask({
      txHash: payload.txHash,
      escrowAddress: payload.escrowAddress,
      onChainTaskId: payload.onChainTaskId,
      clientWallet: task.clientWallet,
      quotedPriceUsdc: task.quotedPriceUsdc || task.budgetUsdc,
      acceptanceCriteriaHash: task.acceptanceCriteriaHash,
      taskId
    });
    const deliveryDeadline = await startDeadline({ ...task, escrowAddress: payload.escrowAddress });
    const latest = getTaskOrThrow(taskId);
    if (sameTxHash(latest.fundTxHash, payload.txHash)) {
      res.json({ task: latest });
      return;
    }
    const funded = taskStore.set({
      ...latest,
      status: "funded" /* Funded */,
      escrowAddress: payload.escrowAddress,
      onChainTaskId: payload.onChainTaskId,
      fundTxHash: payload.txHash,
      deliveryDeadline
    });
    scheduleDeadline(funded);
    void runAgentPipeline(taskId).catch((error) => {
      const current = taskStore.get(taskId);
      if (current && current.status !== "failed" /* Failed */ && current.status !== "refunded" /* Refunded */) {
        taskStore.set({ ...current, status: "failed" /* Failed */ });
      }
      console.error(`Agent pipeline failed for ${taskId}:`, error instanceof Error ? error.message : error);
    });
    await flushPersistence();
    res.json({ task: funded });
  })
);
tasksRouter.get(
  "/tasks/:id",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    const task = getTaskOrThrow(taskId);
    requireTaskAccess(req, taskId);
    await syncTaskFromChain(task);
    await flushPersistence();
    res.json(taskResponse(taskId));
  })
);
tasksRouter.post(
  "/tasks/:id/approve",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    requireTaskAccess(req, taskId);
    let task = await syncTaskFromChain(getTaskOrThrow(taskId));
    if (task.status === "released" /* Released */) {
      res.json({ task });
      return;
    }
    if (task.status !== "submitted" /* Submitted */) {
      throw new HttpError(409, "INVALID_STATUS", "Only submitted tasks can be approved");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }
    const body = jsonObject(req.body);
    const txHash = requireTxHash(body.txHash, "txHash");
    try {
      await chainVerifier.verifyApprove({
        txHash,
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId,
        clientWallet: task.clientWallet
      });
    } catch (error) {
      if (!(error instanceof HttpError) || error.code !== "APPROVE_EVENT_MISSING") {
        throw error;
      }
      await chainVerifier.verifyTimeoutClaim({
        txHash,
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId
      });
    }
    const updated = markTaskReleased(task, txHash);
    await flushPersistence();
    res.json({ task: updated });
  })
);
tasksRouter.post(
  "/tasks/:id/dispute",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    requireTaskAccess(req, taskId);
    let task = await syncTaskFromChain(getTaskOrThrow(taskId));
    if (task.status !== "submitted" /* Submitted */ && task.status !== "approved" /* Approved */) {
      throw new HttpError(409, "INVALID_STATUS", "Only submitted tasks can be disputed");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }
    const body = jsonObject(req.body);
    const payload = {
      txHash: requireTxHash(body.txHash, "txHash"),
      evidenceUri: requireString(body.evidenceUri, "evidenceUri"),
      raisedBy: requireAddress(body.raisedBy, "raisedBy")
    };
    const onChain = await chainVerifier.verifyDispute({
      txHash: payload.txHash,
      escrowAddress: task.escrowAddress,
      onChainTaskId: task.onChainTaskId,
      evidenceUri: payload.evidenceUri,
      raisedBy: payload.raisedBy
    });
    let evidenceUri = onChain.evidenceUri || payload.evidenceUri;
    let warning;
    try {
      const pinned = await pinataClient.pinJson(`agenttrust-dispute-${taskId}`, {
        taskId,
        onChainTaskId: task.onChainTaskId,
        acceptanceCriteriaHash: task.acceptanceCriteriaHash,
        deliverables: task.deliverables.map((item) => ({
          type: item.type,
          location: item.location,
          verified: item.verified
        })),
        raisedBy: payload.raisedBy,
        clientEvidenceUri: payload.evidenceUri,
        disputeTxHash: payload.txHash
      });
      evidenceUri = pinned.uri;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      warning = `On-chain dispute is confirmed, but Pinata pinning failed: ${reason}. Using the verified on-chain evidenceUri ${evidenceUri}.`;
    }
    const updated = taskStore.set({
      ...task,
      status: "disputed" /* Disputed */,
      disputeTxHash: payload.txHash,
      dispute: {
        id: `dispute_${taskId}`,
        taskId,
        onChainTaskId: task.onChainTaskId,
        disputeId: onChain.disputeId,
        raisedBy: payload.raisedBy,
        evidenceUri,
        status: "open" /* Open */,
        klerosCaseUrl: `${CHAIN_CONFIG.klerosCourtUrl}/#/cases/${onChain.disputeId}`,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    });
    await flushPersistence();
    res.json(warning ? { task: updated, warning } : { task: updated });
  })
);
tasksRouter.post(
  "/tasks/:id/ruling",
  asyncHandler(async (req, res) => {
    const taskId = requireTaskId(req.params.id);
    requireTaskAccess(req, taskId);
    let task = await syncTaskFromChain(getTaskOrThrow(taskId));
    if (task.status === "released" /* Released */ || task.status === "refunded" /* Refunded */) {
      res.json({ task });
      return;
    }
    if (task.status !== "disputed" /* Disputed */) {
      throw new HttpError(409, "INVALID_STATUS", "Only disputed tasks can record a ruling");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }
    const body = jsonObject(req.body);
    const payload = {
      txHash: requireTxHash(body.txHash, "txHash"),
      disputeId: requireString(body.disputeId, "disputeId"),
      ruling: Number(body.ruling)
    };
    if (![0, 1, 2].includes(payload.ruling)) {
      throw new HttpError(400, "INVALID_RULING", "ruling must be 0, 1, or 2");
    }
    const onChain = await chainVerifier.readRuling({
      txHash: payload.txHash,
      escrowAddress: task.escrowAddress,
      onChainTaskId: task.onChainTaskId,
      disputeId: payload.disputeId
    });
    if (onChain.ruling !== payload.ruling) {
      throw new HttpError(
        400,
        "RULING_MISMATCH",
        "Client-supplied ruling does not match the ruling read from chain"
      );
    }
    if (payload.ruling === 1 /* AgentWins */) {
      reputationStore.adjust(task.selectedAgents, 8);
    } else {
      reputationStore.adjust(task.selectedAgents, -10);
    }
    const nextStatus = payload.ruling === 1 /* AgentWins */ ? "released" /* Released */ : "refunded" /* Refunded */;
    const updated = taskStore.set({
      ...task,
      status: nextStatus,
      dispute: task.dispute ? {
        ...task.dispute,
        ruling: payload.ruling,
        status: "executed" /* Executed */,
        resolvedAt: (/* @__PURE__ */ new Date()).toISOString()
      } : void 0
    });
    await flushPersistence();
    res.json({ task: updated });
  })
);

// backend/src/static.ts
var import_fs12 = __toESM(require("fs"));
var import_path10 = __toESM(require("path"));
var import_express6 = __toESM(require("express"));
var FRONTEND_DIST = import_path10.default.resolve(BACKEND_ROOT, "../frontend/dist");
var PUBLIC_DIST = import_path10.default.resolve(BACKEND_ROOT, "../public");
function isReservedPath(urlPath) {
  return urlPath === "/api" || urlPath.startsWith("/api/") || urlPath === "/preview" || urlPath.startsWith("/preview/");
}
function looksLikeFile(urlPath) {
  const base = urlPath.split("/").pop() || "";
  return base.includes(".");
}
function resolveStaticDir(preferred = FRONTEND_DIST) {
  for (const distDir of [preferred, PUBLIC_DIST]) {
    if (import_fs12.default.existsSync(import_path10.default.join(distDir, "index.html"))) return distDir;
  }
  return null;
}
function attachFrontendStatic(app, distDir = FRONTEND_DIST) {
  const resolved = resolveStaticDir(distDir);
  if (!resolved) {
    return;
  }
  distDir = resolved;
  const indexHtml = import_path10.default.join(distDir, "index.html");
  app.use(import_express6.default.static(distDir, { index: false, fallthrough: true }));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    if (isReservedPath(req.path) || looksLikeFile(req.path)) {
      next();
      return;
    }
    res.sendFile(indexHtml);
  });
}

// backend/src/app.ts
function createApp() {
  const app = (0, import_express7.default)();
  app.set("trust proxy", 1);
  app.use((0, import_cors.default)({ origin: getFrontendOrigin(), exposedHeaders: ["X-Task-Access-Token"] }));
  app.use(import_express7.default.json({ limit: "1mb" }));
  app.use((err, _req, res, next) => {
    if (err && typeof err === "object" && "type" in err && err.type === "entity.parse.failed") {
      res.status(400).json({ error: "Request body must be valid JSON", code: "INVALID_JSON" });
      return;
    }
    if (err && typeof err === "object" && "type" in err && err.type === "entity.too.large") {
      res.status(413).json({ error: "Request body is too large", code: "PAYLOAD_TOO_LARGE" });
      return;
    }
    next(err);
  });
  app.use("/api", healthRouter);
  app.use("/api", agentsRouter);
  app.use("/api", clarifyRouter);
  app.use("/api", tasksRouter);
  app.use(previewRouter);
  attachFrontendStatic(app);
  app.use((_req, res) => {
    res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  });
  app.use((err, _req, res, _next) => {
    sendError(res, err);
  });
  return app;
}

// src/bootstrap.ts
async function bootstrapApp() {
  try {
    const snapshot = await loadDatabaseSnapshot();
    if (snapshot) {
      taskStore.replaceAll(snapshot.tasks, snapshot.messages);
      reputationStore.replaceAll(snapshot.scores);
      restoreGeneratedFiles(snapshot.files);
      replaceTaskAccessHashes(snapshot.accessHashes);
      restoreDeveloperAgentsFromDatabase(snapshot.developerAgents);
      await flushPersistence();
    }
  } catch (error) {
    console.error(
      "AgentTrust could not load saved tasks",
      error instanceof Error ? error.message : error
    );
  }
  return createApp();
}

// serverless/handler.ts
var appPromise = null;
function getApp() {
  appPromise ??= bootstrapApp().catch((error) => {
    appPromise = null;
    throw error;
  });
  return appPromise;
}
function restoreOriginalUrl(req) {
  const forwarded = typeof req.headers["x-forwarded-uri"] === "string" && req.headers["x-forwarded-uri"] || typeof req.headers["x-invoke-path"] === "string" && req.headers["x-invoke-path"] || "";
  if (forwarded.startsWith("/")) req.url = forwarded;
}
async function handler(req, res) {
  try {
    restoreOriginalUrl(req);
    const app = await getApp();
    app(req, res);
  } catch (error) {
    console.error("AgentTrust API failed to start", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: "The API failed to start",
          code: "STARTUP_FAILED",
          details: error instanceof Error ? error.message : String(error)
        })
      );
    }
  }
}
