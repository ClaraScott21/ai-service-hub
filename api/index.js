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
var import_express7 = __toESM(require("express"), 1);

// backend/src/app.ts
var import_cors = __toESM(require("cors"));
var import_express6 = __toESM(require("express"));

// backend/src/config.ts
var import_dotenv = __toESM(require("dotenv"));
var import_fs = __toESM(require("fs"));
var import_os = __toESM(require("os"));
var import_path = __toESM(require("path"));
var import_url = require("url");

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
  escrowAddress: "0x605A718490B1Bb113d78f58576B7E965e9999c89"
};
var PRE_REGISTERED_AGENT_IDS = [
  "frontend_agent",
  "design_agent",
  "backend_agent",
  "testing_agent"
];

// backend/src/config.ts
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
var GENERATED_ROOT = resolveWritableRoot(
  import_path.default.resolve(BACKEND_ROOT, "generated"),
  "agenttrust-generated"
);
var DATA_ROOT = resolveWritableRoot(import_path.default.resolve(BACKEND_ROOT, "data"), "agenttrust-data");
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

// backend/src/routes/agents.ts
var import_express = require("express");

// backend/src/store/reputation.ts
var import_fs3 = __toESM(require("fs"));
var import_path3 = __toESM(require("path"));

// backend/src/persist.ts
var import_fs2 = __toESM(require("fs"));
var import_path2 = __toESM(require("path"));

// backend/src/db.ts
var import_promises = require("node:fs/promises");
var import_node_path = __toESM(require("node:path"));
var import_pg = __toESM(require("pg"));
var MIGRATIONS_DIR = import_node_path.default.resolve(BACKEND_ROOT, "../migrations");
var databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
var published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
var cache = globalThis;
function isDatabaseEnabled() {
  return databaseUrl !== "" || published;
}
async function sql(text, params = []) {
  if (!isDatabaseEnabled()) {
    return [];
  }
  if (databaseUrl !== "") {
    cache.dbPool ??= new import_pg.default.Pool({
      connectionString: databaseUrl,
      max: 5,
      ssl: databaseUrl.includes("localhost") ? void 0 : { rejectUnauthorized: false }
    });
    return (await cache.dbPool.query(text, params)).rows;
  }
  const building = process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (published && !building) {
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
  const db = new PGlite(process.env.NODE_ENV === "production" ? void 0 : import_node_path.default.join(BACKEND_ROOT, ".pglite"));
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
  return {
    tasks: tasks2.map((row) => row.record),
    messages: Object.fromEntries(messages2.map((row) => [row.task_id, row.messages])),
    scores: Object.fromEntries(scores2.map((row) => [row.agent_id, row.score])),
    files: files.map((row) => ({
      taskId: row.task_id,
      path: row.path,
      content: Buffer.isBuffer(row.content) ? row.content : Buffer.from(row.content)
    })),
    accessHashes: Object.fromEntries(access.map((row) => [row.task_id, row.token_hash]))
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

// backend/src/store/reputation.ts
var REPUTATION_FILE = import_path3.default.join(DATA_ROOT, "reputation.json");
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
function load() {
  try {
    if (!import_fs3.default.existsSync(REPUTATION_FILE)) return defaultScores();
    const parsed = JSON.parse(import_fs3.default.readFileSync(REPUTATION_FILE, "utf8"));
    const scores2 = defaultScores();
    for (const id of PRE_REGISTERED_AGENT_IDS) {
      if (typeof parsed[id] === "number") scores2[id] = clamp(parsed[id]);
    }
    return scores2;
  } catch {
    return defaultScores();
  }
}
var scores = load();
function persist() {
  try {
    import_fs3.default.mkdirSync(DATA_ROOT, { recursive: true });
    import_fs3.default.writeFileSync(REPUTATION_FILE, JSON.stringify(scores, null, 2));
  } catch {
  }
  persistReputationSnapshot(scores);
}
var reputationStore = {
  get(agentId) {
    if (PRE_REGISTERED_AGENT_IDS.includes(agentId)) {
      return scores[agentId];
    }
    return 0;
  },
  snapshot() {
    return { ...scores };
  },
  adjust(agentIds, delta) {
    for (const id of agentIds) {
      if (PRE_REGISTERED_AGENT_IDS.includes(id)) {
        const key = id;
        scores[key] = clamp(scores[key] + delta);
      }
    }
    persist();
  },
  replaceAll(next) {
    scores = defaultScores();
    for (const id of PRE_REGISTERED_AGENT_IDS) {
      if (typeof next[id] === "number") scores[id] = clamp(next[id]);
    }
  },
  resetForTests() {
    scores = defaultScores();
  }
};

// backend/src/agents/registry.ts
var agentWallet = CHAIN_CONFIG.demoWallets.agent;
var BASE_AGENTS = [
  {
    id: "frontend_agent",
    name: "Frontend Agent",
    description: "Builds React storefront pages, product listings, cart, and checkout UI.",
    category: "frontend" /* Frontend */,
    capabilities: ["react", "ui", "checkout"],
    priceUsdc: "2000000",
    walletAddress: agentWallet
  },
  {
    id: "design_agent",
    name: "Design Agent",
    description: "Produces visual assets such as logos and product imagery for a storefront.",
    category: "design" /* Design */,
    capabilities: ["logo", "branding", "product-images"],
    priceUsdc: "1000000",
    walletAddress: agentWallet
  },
  {
    id: "backend_agent",
    name: "Backend Agent",
    description: "Implements catalog, cart, and checkout APIs for the demo store.",
    category: "backend" /* Backend */,
    capabilities: ["api", "catalog", "checkout"],
    priceUsdc: "2000000",
    walletAddress: agentWallet
  },
  {
    id: "testing_agent",
    name: "Testing Agent",
    description: "Checks that the delivered store actually runs and matches acceptance criteria.",
    category: "testing" /* Testing */,
    capabilities: ["verification", "preview", "acceptance-criteria"],
    priceUsdc: "1000000",
    walletAddress: agentWallet
  }
];
var busy = /* @__PURE__ */ new Set();
function isPreRegisteredAgentId(id) {
  return PRE_REGISTERED_AGENT_IDS.includes(id);
}
function getAgentById(id) {
  return listAgents().find((agent) => agent.id === id);
}
function listAgents() {
  return BASE_AGENTS.map((agent) => ({
    ...agent,
    reputation: reputationStore.get(agent.id),
    status: busy.has(agent.id) ? "busy" /* Busy */ : "idle" /* Idle */
  }));
}
function setAgentBusy(agentId, isBusy) {
  if (isBusy) busy.add(agentId);
  else busy.delete(agentId);
}
function quoteAgents(agentIds) {
  let total = 0n;
  for (const id of agentIds) {
    const agent = BASE_AGENTS.find((item) => item.id === id);
    if (!agent) {
      throw new Error(`Unknown agent ${id}`);
    }
    total += BigInt(agent.priceUsdc);
  }
  return total.toString();
}
var PRE_REGISTERED_AGENTS = listAgents();

// backend/src/routes/agents.ts
var agentsRouter = (0, import_express.Router)();
agentsRouter.get("/agents", (_req, res) => {
  const body = { agents: listAgents() };
  res.json(body);
});

// backend/src/routes/health.ts
var import_express2 = require("express");
var healthRouter = (0, import_express2.Router)();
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
var import_fs6 = __toESM(require("fs"));
var import_path6 = __toESM(require("path"));
var import_express3 = require("express");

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

// backend/src/paths.ts
var import_fs4 = __toESM(require("fs"));
var import_path4 = __toESM(require("path"));

// backend/src/validation.ts
var ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
var TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;
var USDC_RE = /^[0-9]+$/;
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
  return import_path4.default.join(GENERATED_ROOT, id);
}
function ensureTaskOutputDir(taskId) {
  const dir = taskOutputDir(taskId);
  import_fs4.default.mkdirSync(dir, { recursive: true });
  return dir;
}
function writeTaskFile(taskId, relativePath, contents) {
  const dir = ensureTaskOutputDir(taskId);
  const resolved = resolveSafeTaskPath(taskId, relativePath);
  import_fs4.default.mkdirSync(import_path4.default.dirname(resolved), { recursive: true });
  import_fs4.default.writeFileSync(resolved, contents);
  persistDeliverableFile(taskId, relativePath, contents);
  if (!import_fs4.default.existsSync(resolved)) {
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
  if (import_path4.default.isAbsolute(normalized) || normalized.split("/").includes("..")) {
    throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
  }
  const resolved = import_path4.default.resolve(dir, normalized);
  const root = import_path4.default.resolve(dir);
  if (resolved !== root && !resolved.startsWith(root + import_path4.default.sep)) {
    throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
  }
  return resolved;
}
function contentTypeFor(filePath) {
  const ext = import_path4.default.extname(filePath).toLowerCase();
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
      return "text/plain; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

// backend/src/store/memory.ts
var import_fs5 = __toESM(require("fs"));
var import_path5 = __toESM(require("path"));
var TASKS_FILE = import_path5.default.join(DATA_ROOT, "tasks.json");
var MESSAGES_FILE = import_path5.default.join(DATA_ROOT, "messages.json");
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
    import_fs5.default.mkdirSync(DATA_ROOT, { recursive: true });
    import_fs5.default.writeFileSync(TASKS_FILE, JSON.stringify([...tasks.values()], null, 2));
    import_fs5.default.writeFileSync(
      MESSAGES_FILE,
      JSON.stringify(Object.fromEntries(messages.entries()), null, 2)
    );
  } catch {
  }
  persistTasksSnapshot([...tasks.values()], Object.fromEntries(messages.entries()));
}
function load2() {
  try {
    if (import_fs5.default.existsSync(TASKS_FILE)) {
      const parsed = JSON.parse(import_fs5.default.readFileSync(TASKS_FILE, "utf8"));
      for (const task of parsed) tasks.set(task.id, task);
    }
    if (import_fs5.default.existsSync(MESSAGES_FILE)) {
      const parsed = JSON.parse(import_fs5.default.readFileSync(MESSAGES_FILE, "utf8"));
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

// backend/src/routes/preview.ts
var previewRouter = (0, import_express3.Router)();
async function servePreview(taskIdParam, relativePath, res) {
  try {
    const taskId = requireTaskId(taskIdParam);
    const task = taskStore.get(taskId);
    if (!task) {
      throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
    }
    const requested = relativePath && relativePath !== "/" ? relativePath : "index.html";
    let filePath = resolveSafeTaskPath(taskId, requested);
    if (import_fs6.default.existsSync(filePath) && import_fs6.default.statSync(filePath).isDirectory()) {
      filePath = import_path6.default.join(filePath, "index.html");
    }
    if (!import_fs6.default.existsSync(filePath) || !import_fs6.default.statSync(filePath).isFile()) {
      const restored = await restoreDeliverableFile(taskId, requested);
      if (restored) filePath = restored;
    }
    if (!import_fs6.default.existsSync(filePath) || !import_fs6.default.statSync(filePath).isFile()) {
      throw new HttpError(404, "PREVIEW_NOT_FOUND", "Preview file not found");
    }
    const root = import_path6.default.resolve(taskOutputDir(taskId));
    if (!import_path6.default.resolve(filePath).startsWith(root + import_path6.default.sep) && import_path6.default.resolve(filePath) !== root) {
      throw new HttpError(400, "PATH_TRAVERSAL", "Path traversal is not allowed");
    }
    res.setHeader("Content-Type", contentTypeFor(filePath));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    import_fs6.default.createReadStream(filePath).pipe(res);
  } catch (error) {
    sendError(res, error);
  }
}
previewRouter.get("/preview/:taskId", (req, res) => {
  void servePreview(req.params.taskId, "index.html", res);
});
previewRouter.get("/preview/:taskId/", (req, res) => {
  void servePreview(req.params.taskId, "index.html", res);
});
previewRouter.get("/preview/:taskId/*", (req, res) => {
  const wildcard = req.params[0] || "";
  void servePreview(req.params.taskId, wildcard, res);
});

// backend/src/routes/tasks.ts
var import_express4 = require("express");

// backend/src/services/chain.ts
var import_fs7 = __toESM(require("fs"));
var import_viem = require("viem");
var import_accounts = require("viem/accounts");
var import_chains = require("viem/chains");
function metadataUriBindsTask(metadataUri, taskId) {
  const uri = metadataUri.trim();
  if (!uri || !taskId) return false;
  return uri.includes(`/preview/${taskId}/`) || uri.endsWith(`/preview/${taskId}`);
}
var overrideVerifier = null;
function loadEscrowArtifact() {
  if (!import_fs7.default.existsSync(SHARED_ABI_PATH)) {
    throw new HttpError(
      503,
      "ESCROW_ABI_MISSING",
      "shared/abi/AgentTrustEscrow.json is missing. Member 1 must deploy and write the ABI first."
    );
  }
  const parsed = JSON.parse(import_fs7.default.readFileSync(SHARED_ABI_PATH, "utf8"));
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
function publicClient() {
  return (0, import_viem.createPublicClient)({
    chain: import_chains.arbitrumSepolia,
    transport: (0, import_viem.http)(getRpcUrl())
  });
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
      const decoded = (0, import_viem.decodeEventLog)({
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
    const key = getAgentPrivateKey();
    if (!key) return null;
    const artifact = loadEscrowArtifact();
    const account = (0, import_accounts.privateKeyToAccount)(key);
    if (!addressesEqual(account.address, CHAIN_CONFIG.demoWallets.agent)) {
      throw new HttpError(
        500,
        "AGENT_KEY_MISMATCH",
        "AGENT_PRIVATE_KEY does not match the Agent Demo wallet"
      );
    }
    const wallet = (0, import_viem.createWalletClient)({
      account,
      chain: import_chains.arbitrumSepolia,
      transport: (0, import_viem.http)(getRpcUrl())
    });
    const hash = await wallet.writeContract({
      address: input.escrowAddress,
      abi: artifact.abi,
      functionName: "submitWork",
      args: [BigInt(input.onChainTaskId), input.deliverableUri]
    });
    const receipt = await publicClient().waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") {
      throw new HttpError(502, "SUBMIT_WORK_FAILED", "submitWork transaction failed");
    }
    return hash;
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
  }
};

// backend/src/agents/messages.ts
function recordMessage(message) {
  taskStore.appendMessage(message.taskId, message);
  const log = taskStore.getMessages(message.taskId);
  writeTaskFile(message.taskId, "messages.json", JSON.stringify(log, null, 2));
  return message;
}

// backend/src/agents/backend-agent.ts
var CATALOG = [
  { id: "stride-one", name: "Stride One", priceUsd: 89, image: "assets/products/stride-one.svg", description: "Everyday trainer with a cushioned sole." },
  { id: "court-low", name: "Court Low", priceUsd: 74, image: "assets/products/court-low.svg", description: "Low-top court shoe for city walking." },
  { id: "trail-peak", name: "Trail Peak", priceUsd: 119, image: "assets/products/trail-peak.svg", description: "Trail runner with a grippy outsole." },
  { id: "night-runner", name: "Night Runner", priceUsd: 99, image: "assets/products/night-runner.svg", description: "Lightweight night-run shoe." },
  { id: "cloud-knit", name: "Cloud Knit", priceUsd: 109, image: "assets/products/cloud-knit.svg", description: "Knit upper with a soft ride." },
  { id: "harbor-boot", name: "Harbor Boot", priceUsd: 129, image: "assets/products/harbor-boot.svg", description: "Water-resistant boot for wet streets." }
];
var CART_CORE = `(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ShoeCart = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function clone(cart) {
    return cart.map(function (item) {
      return { id: item.id, name: item.name, priceUsd: item.priceUsd, quantity: item.quantity };
    });
  }

  function addItem(cart, product, quantity) {
    var qty = quantity == null ? 1 : quantity;
    if (!product || !product.id) throw new Error("product is required");
    if (qty <= 0) throw new Error("quantity must be positive");
    var next = clone(cart || []);
    var existing = next.find(function (item) { return item.id === product.id; });
    if (existing) existing.quantity += qty;
    else next.push({ id: product.id, name: product.name, priceUsd: product.priceUsd, quantity: qty });
    return next;
  }

  function setQuantity(cart, productId, quantity) {
    var next = clone(cart || []);
    if (quantity <= 0) return next.filter(function (item) { return item.id !== productId; });
    return next.map(function (item) {
      if (item.id === productId) item.quantity = quantity;
      return item;
    });
  }

  function removeItem(cart, productId) {
    return clone(cart || []).filter(function (item) { return item.id !== productId; });
  }

  function cartTotal(cart) {
    return (cart || []).reduce(function (sum, item) {
      return sum + item.priceUsd * item.quantity;
    }, 0);
  }

  function checkout(cart, customer) {
    if (!cart || cart.length === 0) {
      return { ok: false, error: "Cart is empty" };
    }
    if (!customer || !customer.name || !customer.email || !customer.address) {
      return { ok: false, error: "Name, email, and address are required" };
    }
    if (String(customer.email).indexOf("@") === -1) {
      return { ok: false, error: "Email is invalid" };
    }
    return {
      ok: true,
      orderId: "ord_" + Date.now().toString(36),
      totalUsd: cartTotal(cart),
      items: clone(cart),
      customer: {
        name: customer.name,
        email: customer.email,
        address: customer.address
      }
    };
  }

  return {
    addItem: addItem,
    setQuantity: setQuantity,
    removeItem: removeItem,
    cartTotal: cartTotal,
    checkout: checkout
  };
});
`;
async function runBackendAgent(taskId) {
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "backend_agent",
    action: "execute_task",
    requirements: { description: "Write catalog data and cart/checkout logic" },
    status: "running"
  });
  writeTaskFile(taskId, "data/catalog.json", JSON.stringify({ products: CATALOG }, null, 2));
  writeTaskFile(taskId, "js/cart-core.js", CART_CORE);
  writeTaskFile(
    taskId,
    "js/catalog.js",
    `window.SHOE_CATALOG = ${JSON.stringify(CATALOG, null, 2)};
`
  );
  const deliverable = {
    type: "api",
    location: `generated/${taskId}/js/cart-core.js`,
    summary: "Backend Agent wrote catalog data and working cart/checkout logic to disk.",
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
    evidence: [
      `generated/${taskId}/data/catalog.json`,
      `generated/${taskId}/js/cart-core.js`,
      `generated/${taskId}/js/catalog.js`
    ]
  });
  return deliverable;
}

// backend/src/agents/design.ts
var PRODUCTS = [
  { id: "stride-one", name: "Stride One", color: "#1d4ed8" },
  { id: "court-low", name: "Court Low", color: "#b45309" },
  { id: "trail-peak", name: "Trail Peak", color: "#047857" },
  { id: "night-runner", name: "Night Runner", color: "#6d28d9" },
  { id: "cloud-knit", name: "Cloud Knit", color: "#0f766e" },
  { id: "harbor-boot", name: "Harbor Boot", color: "#9f1239" }
];
function shoeSvg(name, color) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="${name}">
  <rect width="320" height="200" fill="#f8fafc"/>
  <ellipse cx="160" cy="168" rx="110" ry="12" fill="#cbd5e1"/>
  <path d="M48 128c18-46 62-78 118-78 28 0 52 10 74 28l28 22c10 8 16 18 16 30v10H48v-12z" fill="${color}"/>
  <path d="M70 128c22-8 48-12 78-12 36 0 70 8 102 22" fill="none" stroke="#fff" stroke-width="6" opacity="0.7"/>
  <circle cx="214" cy="92" r="8" fill="#fff"/>
</svg>`;
}
async function runDesignAgent(taskId, hiredBy) {
  recordMessage({
    taskId,
    fromAgent: hiredBy,
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy,
      assets: ["logo", "brand", "styling", "product-images"]
    },
    status: "assigned",
    summary: "Frontend Agent subcontracted Design Agent for logo, brand, and styling assets."
  });
  const logo = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" role="img" aria-label="Stride Market logo">
  <rect width="240" height="64" rx="12" fill="#0f172a"/>
  <path d="M18 40c8-16 22-24 40-24 10 0 18 4 26 10l10 8c4 3 6 7 6 12H18z" fill="#38bdf8"/>
  <text x="112" y="40" font-family="Georgia, serif" font-size="22" fill="#f8fafc">Stride</text>
</svg>`;
  const brandCss = `:root {
  --brand-ink: #0f172a;
  --brand-accent: #0284c7;
  --brand-bg: #f8fafc;
  --brand-card: #ffffff;
  --brand-muted: #475569;
}
body { background: var(--brand-bg); color: var(--brand-ink); }
.brand-bar { background: var(--brand-ink); color: white; }
.btn-primary { background: var(--brand-accent); color: white; }
`;
  writeTaskFile(taskId, "assets/logo.svg", logo);
  writeTaskFile(taskId, "css/brand.css", brandCss);
  writeTaskFile(
    taskId,
    "brand.json",
    JSON.stringify(
      {
        name: "Stride Market",
        tagline: "Shoes for the demo floor",
        hiredBy,
        producedBy: "design_agent"
      },
      null,
      2
    )
  );
  for (const product of PRODUCTS) {
    writeTaskFile(taskId, `assets/products/${product.id}.svg`, shoeSvg(product.name, product.color));
  }
  const deliverable = {
    type: "design",
    location: `generated/${taskId}/assets/logo.svg`,
    summary: "Design Agent wrote a real logo, brand CSS, and product SVGs to disk.",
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
      `generated/${taskId}/assets/logo.svg`,
      `generated/${taskId}/css/brand.css`,
      `generated/${taskId}/brand.json`
    ]
  });
  return deliverable;
}

// backend/src/agents/frontend.ts
var STORE_CSS = `* { box-sizing: border-box; }
body { margin: 0; font-family: Georgia, "Times New Roman", serif; }
.brand-bar { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; }
.brand-bar img { height: 40px; }
.brand-bar nav a { color: white; margin-left: 16px; text-decoration: none; }
main { max-width: 1080px; margin: 0 auto; padding: 24px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
.card { background: var(--brand-card); border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; }
.card img { width: 100%; height: 140px; object-fit: contain; }
.btn-primary, button { border: 0; border-radius: 999px; padding: 10px 16px; cursor: pointer; }
.cart-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #e2e8f0; }
form { display: grid; gap: 12px; max-width: 420px; }
input, textarea { padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
.muted { color: var(--brand-muted); }
`;
var CART_JS = `const CART_KEY = "stride-market-cart";

function loadCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || "[]"); }
  catch { return []; }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCartCount();
}

function renderCartCount() {
  var count = loadCart().reduce(function (sum, item) { return sum + item.quantity; }, 0);
  document.querySelectorAll("[data-cart-count]").forEach(function (node) {
    node.textContent = String(count);
  });
}

function addToCart(productId) {
  var product = (window.SHOE_CATALOG || []).find(function (item) { return item.id === productId; });
  if (!product) return;
  saveCart(window.ShoeCart.addItem(loadCart(), product, 1));
}

function renderListings() {
  var root = document.getElementById("product-grid");
  if (!root) return;
  root.innerHTML = (window.SHOE_CATALOG || []).map(function (product) {
    return '<article class="card" data-product-id="' + product.id + '">' +
      '<img src="' + product.image + '" alt="' + product.name + '">' +
      "<h3>" + product.name + "</h3>" +
      '<p class="muted">' + product.description + "</p>" +
      "<p>$" + product.priceUsd.toFixed(2) + "</p>" +
      '<button class="btn-primary" data-add="' + product.id + '">Add to cart</button>' +
      "</article>";
  }).join("");
  root.querySelectorAll("[data-add]").forEach(function (button) {
    button.addEventListener("click", function () {
      addToCart(button.getAttribute("data-add"));
    });
  });
}

function renderCartPage() {
  var root = document.getElementById("cart-root");
  if (!root) return;
  var cart = loadCart();
  if (cart.length === 0) {
    root.innerHTML = "<p>Your cart is empty.</p>";
    return;
  }
  root.innerHTML = cart.map(function (item) {
    return '<div class="cart-row"><span>' + item.name + " \xD7 " + item.quantity +
      "</span><span>$" + (item.priceUsd * item.quantity).toFixed(2) +
      '</span><button data-remove="' + item.id + '">Remove</button></div>';
  }).join("") + "<p><strong>Total: $" + window.ShoeCart.cartTotal(cart).toFixed(2) + "</strong></p>";
  root.querySelectorAll("[data-remove]").forEach(function (button) {
    button.addEventListener("click", function () {
      saveCart(window.ShoeCart.removeItem(loadCart(), button.getAttribute("data-remove")));
      renderCartPage();
    });
  });
}

document.addEventListener("DOMContentLoaded", function () {
  renderCartCount();
  renderListings();
  renderCartPage();
});
`;
var CHECKOUT_JS = `document.addEventListener("DOMContentLoaded", function () {
  var form = document.getElementById("checkout-form");
  var result = document.getElementById("checkout-result");
  var summary = document.getElementById("checkout-summary");
  if (!form) return;
  var cart = JSON.parse(localStorage.getItem("stride-market-cart") || "[]");
  if (summary) {
    summary.textContent = cart.length
      ? "Total: $" + window.ShoeCart.cartTotal(cart).toFixed(2)
      : "Your cart is empty.";
  }
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var customer = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      address: form.address.value.trim()
    };
    var outcome = window.ShoeCart.checkout(cart, customer);
    if (!outcome.ok) {
      result.textContent = outcome.error;
      return;
    }
    localStorage.setItem("stride-market-cart", "[]");
    result.textContent = "Order " + outcome.orderId + " placed. Total $" + outcome.totalUsd.toFixed(2);
    form.reset();
  });
});
`;
function pageShell(title, body) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} \xB7 Stride Market</title>
  <link rel="stylesheet" href="css/brand.css">
  <link rel="stylesheet" href="css/store.css">
</head>
<body>
  <header class="brand-bar">
    <img src="assets/logo.svg" alt="Stride Market logo">
    <nav>
      <a href="index.html">Shop</a>
      <a href="cart.html">Cart (<span data-cart-count>0</span>)</a>
      <a href="checkout.html">Checkout</a>
    </nav>
  </header>
  <main>
    ${body}
  </main>
  <script src="js/catalog.js"></script>
  <script src="js/cart-core.js"></script>
  <script src="js/cart.js"></script>
  <script src="js/checkout.js"></script>
</body>
</html>
`;
}
async function runFrontendAgent(taskId) {
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "frontend_agent",
    action: "execute_task",
    requirements: { description: "Build the shoe storefront, cart, and checkout pages" },
    status: "running"
  });
  recordMessage({
    taskId,
    fromAgent: "frontend_agent",
    toAgent: "design_agent",
    action: "subcontract_task",
    requirements: {
      hiredBy: "frontend_agent",
      need: "logo, brand, and styling assets"
    },
    status: "requested",
    summary: "Frontend Agent is hiring Design Agent before building the storefront."
  });
  await runDesignAgent(taskId, "frontend_agent");
  writeTaskFile(taskId, "css/store.css", STORE_CSS);
  writeTaskFile(taskId, "js/cart.js", CART_JS);
  writeTaskFile(taskId, "js/checkout.js", CHECKOUT_JS);
  writeTaskFile(
    taskId,
    "index.html",
    pageShell(
      "Shop",
      `<h1>Stride Market</h1>
    <p class="muted">Product listings with a working cart and checkout.</p>
    <section id="product-grid" class="grid" data-product-listings></section>`
    )
  );
  writeTaskFile(
    taskId,
    "cart.html",
    pageShell("Cart", `<h1>Shopping cart</h1><section id="cart-root" data-cart></section><p><a href="checkout.html">Proceed to checkout</a></p>`)
  );
  writeTaskFile(
    taskId,
    "checkout.html",
    pageShell(
      "Checkout",
      `<h1>Checkout</h1>
    <p id="checkout-summary"></p>
    <form id="checkout-form" data-checkout>
      <label>Name <input name="name" required></label>
      <label>Email <input name="email" type="email" required></label>
      <label>Address <textarea name="address" required></textarea></label>
      <button class="btn-primary" type="submit">Place order</button>
    </form>
    <p id="checkout-result" role="status"></p>`
    )
  );
  const deliverable = {
    type: "website",
    location: `generated/${taskId}/index.html`,
    previewUrl: `/preview/${taskId}/`,
    summary: "Frontend Agent wrote a working shoe store after subcontracting Design Agent.",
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
    evidence: [
      `generated/${taskId}/index.html`,
      `generated/${taskId}/cart.html`,
      `generated/${taskId}/checkout.html`
    ]
  });
  return deliverable;
}

// backend/src/agents/testing.ts
var import_fs8 = __toESM(require("fs"));
var import_path7 = __toESM(require("path"));
var import_module = require("module");
var require2 = (0, import_module.createRequire)(__filename);
var REQUIRED_FILES = [
  "index.html",
  "cart.html",
  "checkout.html",
  "css/brand.css",
  "css/store.css",
  "js/catalog.js",
  "js/cart-core.js",
  "js/cart.js",
  "js/checkout.js",
  "data/catalog.json",
  "assets/logo.svg",
  "brand.json"
];
function check(name, ok, detail) {
  return { name, ok, detail };
}
function verifyShoeStoreOnDisk(taskId) {
  const checks = [];
  const root = taskOutputDir(taskId);
  for (const relative of REQUIRED_FILES) {
    const filePath = resolveSafeTaskPath(taskId, relative);
    const exists = import_fs8.default.existsSync(filePath) && import_fs8.default.statSync(filePath).isFile();
    checks.push(
      check(
        `file:${relative}`,
        exists,
        exists ? `${relative} exists on disk` : `${relative} is missing`
      )
    );
  }
  const indexPath = import_path7.default.join(root, "index.html");
  const checkoutPath = import_path7.default.join(root, "checkout.html");
  const cartPath = import_path7.default.join(root, "cart.html");
  const catalogPath = import_path7.default.join(root, "data/catalog.json");
  if (import_fs8.default.existsSync(indexPath)) {
    const html = import_fs8.default.readFileSync(indexPath, "utf8");
    checks.push(check("listings-markup", html.includes("data-product-listings"), "index.html has product listings"));
    checks.push(check("logo-markup", html.includes("assets/logo.svg"), "index.html references the Design Agent logo"));
  }
  if (import_fs8.default.existsSync(cartPath)) {
    const html = import_fs8.default.readFileSync(cartPath, "utf8");
    checks.push(check("cart-markup", html.includes("data-cart"), "cart.html has a cart root"));
  }
  if (import_fs8.default.existsSync(checkoutPath)) {
    const html = import_fs8.default.readFileSync(checkoutPath, "utf8");
    checks.push(check("checkout-markup", html.includes("data-checkout"), "checkout.html has a checkout form"));
  }
  if (import_fs8.default.existsSync(catalogPath)) {
    const catalog = JSON.parse(import_fs8.default.readFileSync(catalogPath, "utf8"));
    const products = catalog.products || [];
    checks.push(check("catalog-count", products.length >= 6, `catalog has ${products.length} products`));
  }
  const cartCorePath = import_path7.default.join(root, "js/cart-core.js");
  if (import_fs8.default.existsSync(cartCorePath)) {
    try {
      const resolved = require2.resolve(cartCorePath);
      delete require2.cache[resolved];
      const ShoeCart = require2(cartCorePath);
      const product = { id: "stride-one", name: "Stride One", priceUsd: 89 };
      let cart = ShoeCart.addItem([], product, 1);
      cart = ShoeCart.addItem(cart, product, 2);
      const total = ShoeCart.cartTotal(cart);
      checks.push(check("cart-add", cart[0]?.quantity === 3, `cart quantity is ${cart[0]?.quantity}`));
      checks.push(check("cart-total", total === 267, `cart total is ${total}`));
      const emptyCheckout = ShoeCart.checkout([], {
        name: "Ada",
        email: "ada@example.com",
        address: "1 Demo Street"
      });
      checks.push(check("checkout-empty", emptyCheckout.ok === false, "empty cart cannot checkout"));
      const paid = ShoeCart.checkout(cart, {
        name: "Ada",
        email: "ada@example.com",
        address: "1 Demo Street"
      });
      checks.push(
        check("checkout-success", paid.ok === true && paid.totalUsd === 267, `checkout result ${JSON.stringify(paid)}`)
      );
      const removed = ShoeCart.removeItem(cart, "stride-one");
      checks.push(check("cart-remove", removed.length === 0, "removeItem clears the product"));
    } catch (error) {
      checks.push(
        check(
          "cart-runtime",
          false,
          error instanceof Error ? error.message : "cart-core.js failed to execute"
        )
      );
    }
  }
  const report = {
    taskId,
    passed: checks.every((item) => item.ok),
    checks,
    verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  writeTaskFile(taskId, "test-report.json", JSON.stringify(report, null, 2));
  return report;
}
async function runTestingAgent(taskId) {
  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "testing_agent",
    action: "execute_task",
    requirements: { description: "Verify generated files exist and cart/checkout work" },
    status: "running"
  });
  const report = verifyShoeStoreOnDisk(taskId);
  const deliverable = {
    type: "test-report",
    location: `generated/${taskId}/test-report.json`,
    previewUrl: `${getPublicBaseUrl()}/preview/${taskId}/`,
    summary: report.passed ? "Testing Agent verified that the shoe store files exist and cart/checkout work." : "Testing Agent found missing files or broken cart/checkout behavior.",
    verified: report.passed
  };
  recordMessage({
    taskId,
    fromAgent: "testing_agent",
    toAgent: "orchestrator",
    action: "verification_complete",
    status: report.passed ? "completed" : "failed",
    deliverable,
    summary: deliverable.summary,
    evidence: report.checks.map((item) => `${item.name}:${item.ok ? "pass" : "fail"}`)
  });
  return { deliverable, report };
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
  let task = taskStore.get(taskId);
  if (!task) {
    throw new Error(`Task ${taskId} not found`);
  }
  const selected = task.selectedAgents;
  for (const agentId of selected) setAgentBusy(agentId, true);
  try {
    task = taskStore.set({ ...task, status: "running" /* Running */ });
    recordMessage({
      taskId,
      fromAgent: "orchestrator",
      toAgent: "frontend_agent",
      action: "execute_task",
      requirements: { description: task.description },
      budgetUsdc: task.quotedPriceUsdc,
      status: "running",
      summary: "Orchestrator started the funded agent pipeline."
    });
    if (selected.includes("backend_agent")) {
      task = taskStore.set(updateSubtask(task, "backend_agent", "running" /* Running */));
      const backendDeliverable = await runBackendAgent(taskId);
      task = taskStore.set({
        ...updateSubtask(task, "backend_agent", "completed" /* Completed */, backendDeliverable),
        deliverables: [...task.deliverables, backendDeliverable]
      });
    }
    if (selected.includes("frontend_agent")) {
      task = taskStore.set(updateSubtask(task, "frontend_agent", "running" /* Running */));
      if (selected.includes("design_agent")) {
        task = taskStore.set(updateSubtask(task, "design_agent", "running" /* Running */));
      }
      const frontendDeliverable = await runFrontendAgent(taskId);
      const previewUrl = `${getPublicBaseUrl()}/preview/${taskId}/`;
      frontendDeliverable.previewUrl = previewUrl;
      task = taskStore.get(taskId);
      task = taskStore.set({
        ...updateSubtask(
          updateSubtask(task, "frontend_agent", "completed" /* Completed */, frontendDeliverable),
          "design_agent",
          "completed" /* Completed */,
          {
            type: "design",
            location: `generated/${taskId}/assets/logo.svg`,
            summary: "Design Agent delivered logo and brand assets after being hired by frontend_agent.",
            verified: false
          }
        ),
        deliverables: [...task.deliverables, frontendDeliverable]
      });
    }
    task = taskStore.set(updateSubtask(task, "testing_agent", "running" /* Running */));
    const { deliverable, report } = await runTestingAgent(taskId);
    task = taskStore.get(taskId);
    if (!report.passed) {
      reputationStore.adjust(selected, -5);
      return taskStore.set({
        ...updateSubtask(task, "testing_agent", "failed" /* Failed */, deliverable),
        deliverables: [...task.deliverables, deliverable],
        status: "failed" /* Failed */
      });
    }
    const verifiedDeliverables = [...task.deliverables, deliverable].map((item) => ({
      ...item,
      verified: true
    }));
    const previewUri = `${getPublicBaseUrl()}/preview/${taskId}/`;
    task = taskStore.set({
      ...updateSubtask(task, "testing_agent", "completed" /* Completed */, deliverable),
      deliverables: verifiedDeliverables,
      status: "running" /* Running */,
      metadataUri: previewUri
    });
    reputationStore.adjust(selected, 2);
    if (!task.escrowAddress || !task.onChainTaskId) {
      recordMessage({
        taskId,
        fromAgent: "orchestrator",
        toAgent: "client",
        action: "submit_work_pending",
        status: "pending",
        summary: "Deliverables passed Testing Agent verification, but the task is missing escrow funding data so on-chain submitWork cannot be confirmed. approveWork and raiseDispute would revert until submitWork lands."
      });
      return task;
    }
    let submitError;
    try {
      await chainVerifier.submitWorkIfConfigured({
        escrowAddress: task.escrowAddress,
        onChainTaskId: task.onChainTaskId,
        deliverableUri: previewUri
      });
    } catch (error) {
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
      summary: "Deliverables passed Testing Agent verification, but on-chain submitWork has not landed yet. approveWork and raiseDispute will revert until the agent wallet submits work on Arbitrum Sepolia.",
      evidence: [
        submitError || "AGENT_PRIVATE_KEY is missing or submitWork was not confirmed on-chain."
      ]
    });
    return taskStore.get(taskId);
  } catch (error) {
    const current = taskStore.get(taskId);
    if (current) {
      taskStore.set({ ...current, status: "failed" /* Failed */ });
    }
    throw error;
  } finally {
    for (const agentId of selected) setAgentBusy(agentId, false);
    await flushPersistence();
  }
}

// backend/src/middleware/planRateLimit.ts
var buckets = /* @__PURE__ */ new Map();
function clientKey(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}
function hit(key, max, windowMs, now) {
  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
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
function planRateLimit(req, res, next) {
  const windowMs = getPlanRateLimitWindowMs();
  const now = Date.now();
  const perIp = hit(`plan:${clientKey(req)}`, getPlanRateLimitMax(), windowMs, now);
  if (perIp.limited) {
    reject(res, perIp.retryAfterSec, getPlanRateLimitMax(), windowMs, "Too many plan requests.");
    return;
  }
  const global = hit("plan:global", getPlanRateLimitGlobalMax(), windowMs, now);
  if (global.limited) {
    reject(res, global.retryAfterSec, getPlanRateLimitGlobalMax(), windowMs, "Too many plan requests.");
    return;
  }
  next();
}
function confirmFundedRateLimit(req, res, next) {
  const windowMs = getPlanRateLimitWindowMs();
  const max = getConfirmFundedRateLimitMax();
  const result = hit(`confirm:${clientKey(req)}`, max, windowMs, nowMs());
  if (result.limited) {
    reject(res, result.retryAfterSec, max, windowMs, "Too many funding checks.");
    return;
  }
  next();
}
function nowMs() {
  return Date.now();
}

// backend/src/orchestrator/index.ts
var import_crypto = require("crypto");

// backend/src/hash.ts
var import_viem2 = require("viem");
function hashAcceptanceCriteria(criteria) {
  return (0, import_viem2.keccak256)((0, import_viem2.toBytes)(criteria));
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
      max_tokens: 2e3,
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
async function callGemini(system, user) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new HttpError(503, "LLM_NOT_CONFIGURED", "GEMINI_API_KEY is not set in backend/.env");
  }
  const model = getGeminiModel();
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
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
      })
    }
  );
  if (!response.ok) {
    await response.text();
    throw new HttpError(502, "LLM_REQUEST_FAILED", "Gemini API request failed", {
      status: response.status
    });
  }
  return parseGeminiResponse(await response.json());
}
var llmClient = {
  async completeJson(system, user) {
    if (overrideClient) return overrideClient.completeJson(system, user);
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

// backend/src/orchestrator/index.ts
var MAX_AI_ACCEPTANCE_CRITERIA = 4;
var ORCHESTRATOR_SYSTEM_PROMPT = `You are the AgentTrust Orchestrator.
Decompose the client's task into specialist subtasks.
You may assign work only to these pre-registered agents:
- frontend_agent: storefront UI, product listings, cart, checkout pages
- design_agent: logo, brand, styling assets
- backend_agent: catalog, cart, and checkout data/logic
- testing_agent: verify files exist and cart/checkout actually work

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
- For a shoe-store website, include frontend, design, backend, and testing.
- design_agent may be subcontracted later by frontend_agent; still include design work in the plan.
- Keep the client's original acceptance criteria intact. Do not rewrite, drop, paraphrase, or repeat them.
- acceptanceCriteria must contain only the extra criteria you add, numbered. Use an empty string if the client's list is already complete.
- Append at most ${MAX_AI_ACCEPTANCE_CRITERIA} additional acceptance criteria. Prefer 2 to ${MAX_AI_ACCEPTANCE_CRITERIA} crisp items, and only when they add a check the client did not already list.
- Every additional criterion MUST be concrete, specific, and objectively verifiable as pass/fail by an automated check or a Kleros dispute juror. Specify observable behavior, elements, counts, or state transitions.
- Good examples: "Cart updates item quantity and subtotal immediately when adding/removing a product"; "Submitting the checkout form displays an order confirmation summary".
- Never use vague or subjective phrases such as "looks good", "user-friendly", "high quality", "responsive and modern", or "works well".
- Do not invent agents, prices, or transaction hashes.`;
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
    acceptanceCriteria: requireBoundedString(input.acceptanceCriteria, "acceptanceCriteria", 4e3)
  };
}
function normalizePlan(raw, request) {
  if (!raw || typeof raw !== "object") {
    throw new HttpError(502, "LLM_INVALID_PLAN", "Orchestrator LLM returned an invalid plan");
  }
  const plan = raw;
  const llmAgents = unique(asStringArray(plan.selectedAgents).filter(isPreRegisteredAgentId));
  const rawSubtasks = Array.isArray(plan.subtasks) ? plan.subtasks : [];
  const subtasks = rawSubtasks.map((item) => ({
    assignedAgent: typeof item.assignedAgent === "string" ? item.assignedAgent : "",
    description: typeof item.description === "string" ? item.description.trim() : ""
  })).filter((item) => isPreRegisteredAgentId(item.assignedAgent) && item.description.length > 0);
  if (subtasks.length === 0) {
    throw new HttpError(
      502,
      "LLM_INVALID_PLAN",
      "Orchestrator LLM did not return valid subtasks for the pre-registered agents"
    );
  }
  const selectedAgents = unique([
    ...llmAgents,
    ...subtasks.map((item) => item.assignedAgent)
  ]);
  if (selectedAgents.includes("frontend_agent") && !selectedAgents.includes("design_agent")) {
    selectedAgents.push("design_agent");
  }
  if (!selectedAgents.includes("testing_agent")) {
    selectedAgents.push("testing_agent");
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
  const userPrompt = JSON.stringify(
    {
      description: request.description,
      budgetUsdc: request.budgetUsdc,
      clientAcceptanceCriteria: request.acceptanceCriteria,
      agents: PRE_REGISTERED_AGENT_IDS,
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
  const raw = await llmClient.completeJson(ORCHESTRATOR_SYSTEM_PROMPT, userPrompt);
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
  const taskId = `task_${(0, import_crypto.randomUUID)()}`;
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
    createdAt: now,
    updatedAt: now
  };
  const saved = taskStore.set(task);
  await flushPersistence();
  return saved;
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
function requireTaskAccess(req, taskId) {
  const token = readTaskAccessToken(req);
  const expected = tokenHashes.get(taskId);
  if (!token || !expected || !hashesEqual(hashToken(token), expected)) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found");
  }
}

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
async function syncTaskFromChain(task) {
  if (!task.escrowAddress || !task.onChainTaskId) {
    return task;
  }
  let onChain;
  try {
    onChain = await chainVerifier.readTask(task.escrowAddress, task.onChainTaskId);
  } catch {
    return task;
  }
  let current = task;
  const submittedOnChain = onChain.status === 2 /* Submitted */ || onChain.status === 3 /* Disputed */ || onChain.status === 4 /* Released */ || onChain.status === 5 /* Refunded */;
  if ((current.status === "running" /* Running */ || current.status === "funded" /* Funded */) && deliverablesVerified(current) && submittedOnChain) {
    current = taskStore.set({ ...current, status: "submitted" /* Submitted */ });
  }
  if ((current.status === "submitted" /* Submitted */ || current.status === "approved" /* Approved */) && onChain.status === 4 /* Released */) {
    current = markTaskReleased(current);
  }
  return current;
}

// backend/src/routes/tasks.ts
var tasksRouter = (0, import_express4.Router)();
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
    const body = req.body;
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
    const funded = taskStore.set({
      ...task,
      status: "funded" /* Funded */,
      escrowAddress: payload.escrowAddress,
      onChainTaskId: payload.onChainTaskId,
      fundTxHash: payload.txHash
    });
    void runAgentPipeline(taskId).catch((error) => {
      const current = taskStore.get(taskId);
      if (current && current.status !== "failed" /* Failed */) {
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
    const body = req.body;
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
    const body = req.body;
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
        klerosCaseUrl: `${CHAIN_CONFIG.klerosCourtUrl}/cases/${onChain.disputeId}`,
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
    const task = getTaskOrThrow(taskId);
    if (task.status !== "disputed" /* Disputed */) {
      throw new HttpError(409, "INVALID_STATUS", "Only disputed tasks can record a ruling");
    }
    if (!task.escrowAddress || !task.onChainTaskId) {
      throw new HttpError(409, "NOT_FUNDED", "Task is missing escrow funding data");
    }
    const body = req.body;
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
var import_fs9 = __toESM(require("fs"));
var import_path8 = __toESM(require("path"));
var import_express5 = __toESM(require("express"));
var FRONTEND_DIST = import_path8.default.resolve(BACKEND_ROOT, "../frontend/dist");
var PUBLIC_DIST = import_path8.default.resolve(BACKEND_ROOT, "../public");
function isReservedPath(urlPath) {
  return urlPath === "/api" || urlPath.startsWith("/api/") || urlPath === "/preview" || urlPath.startsWith("/preview/");
}
function looksLikeFile(urlPath) {
  const base = urlPath.split("/").pop() || "";
  return base.includes(".");
}
function resolveStaticDir(preferred = FRONTEND_DIST) {
  for (const distDir of [preferred, PUBLIC_DIST]) {
    if (import_fs9.default.existsSync(import_path8.default.join(distDir, "index.html"))) return distDir;
  }
  return null;
}
function attachFrontendStatic(app, distDir = FRONTEND_DIST) {
  const resolved = resolveStaticDir(distDir);
  if (!resolved) {
    return;
  }
  distDir = resolved;
  const indexHtml = import_path8.default.join(distDir, "index.html");
  app.use(import_express5.default.static(distDir, { index: false, fallthrough: true }));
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
  const app = (0, import_express6.default)();
  app.set("trust proxy", 1);
  app.use((0, import_cors.default)({ origin: getFrontendOrigin(), exposedHeaders: ["X-Task-Access-Token"] }));
  app.use(import_express6.default.json({ limit: "1mb" }));
  app.use("/api", healthRouter);
  app.use("/api", agentsRouter);
  app.use("/api", tasksRouter);
  app.use(previewRouter);
  attachFrontendStatic(app);
  app.use((_req, res) => {
    res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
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
