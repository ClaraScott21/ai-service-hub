# `/backend` — Member 3

Node.js + Express + TypeScript API, Orchestrator, and agents.

**Owner:** Member 3, including `/shared/types.ts`. Other members and their AI assistants must not edit this folder or the shared types without agreement.

Read `/CLAUDE.md` before changing code.

## What runs now

```
GET    /api/health
GET    /api/agents
POST   /api/agents
GET    /api/agents/:id/jobs
PATCH  /api/agents/:id
DELETE /api/agents/:id
POST   /api/tasks/plan
POST   /api/tasks/:id/confirm-funded
GET    /api/tasks/:id
POST   /api/tasks/:id/approve
POST   /api/tasks/:id/dispute
POST   /api/tasks/:id/ruling
GET    /preview/:taskId/
GET    /preview/:taskId/*
```

`GET /api/agents` returns the four pre-registered agents with live reputation, plus any developer agents registered through `POST /api/agents`:

- `frontend_agent`
- `design_agent`
- `backend_agent`
- `testing_agent`

All four built-in agents use the Agent Demo wallet `0x6c6e5D82892b46382D24bca272da895Acd59dd76`. Registered developer agents keep the wallet supplied at registration and include `endpointUrl`.

`POST /api/tasks/plan` calls the configured Claude, Grok, or Gemini API. If no provider key is set, the route returns `503 LLM_NOT_CONFIGURED`. It does not invent a plan.

`POST /api/tasks/:id/confirm-funded` reads the Arbitrum Sepolia receipt and escrow `getTask`. It does not trust the client body alone. After verification it starts the agent pipeline asynchronously.

The pipeline writes a real custom website under `backend/generated/<taskId>/` for the client's actual task prompt. Design Agent writes `logo.svg`, `styles.css`, and `design-tokens.json`. Backend Agent writes `data.json` and `store.js`. Frontend Agent hires Design Agent with `action: "subcontract_task"` and `hiredBy: "frontend_agent"`, then writes `index.html` and `app.js`. Testing Agent checks that the files exist, parse cleanly, and match the acceptance criteria before the task is marked `submitted`. If the LLM is not configured or returns invalid output, the subtask fails with the real error. The pipeline does not fall back to a hardcoded shoe store.

`testing_agent` is only for website tasks. When a plan hires registered developer agents and does not include the built-in website agents (`frontend_agent`, `design_agent`, `backend_agent`), the pipeline does not hire Testing Agent. It requires at least one non-empty deliverable and checks syntax such as JSON and JavaScript parsing, then marks the delivered files `verified: true` with a preview URL. `GET /preview/:taskId/` still serves `index.html` when that file exists. If it does not, the preview route returns a safe HTML page of the delivered files so the client can review markdown, JSON, or text output.

## Delivery deadline and refund

The client picks 10, 30, or 60 minutes (`deliveryMinutes` in `POST /api/tasks/plan`, 30 by default). The time starts when the payment is confirmed, and the backend saves it as `deliveryDeadline`.

- If the work is late, the backend stops the pipeline, never calls `submitWork` for that task, and calls `refundFailedTask` with `AGENT_PRIVATE_KEY`. If an agent fails, it refunds at once.
- The deadline is checked when the task is loaded, when a developer's jobs are loaded, and just before `submitWork`. A timer helps while the server is awake, but nothing depends on it.
- The status is `failed` until the escrow itself shows `Refunded`. `refundTxHash` only means that a refund was sent. Each load tries an unfinished refund again.
- **Not active on the live escrow yet.** `0x94cA73ac89Dd505691e2CC50E221b8f5762d3601` has no `refundFailedTask`, so a late task there would lock its USDC forever. The backend checks the deployed code after each payment. Without that function, `deliveryDeadline` stays empty and late work is still submitted.

## Folder map

- `src/index.ts` — process entry
- `src/app.ts` — Express app, CORS, JSON, preview
- `src/routes/` — HTTP routes
- `src/orchestrator/` — LLM decomposition and agent selection
- `src/agents/` — registry, pipeline, specialist agents
- `src/services/` — LLM, chain verification, Pinata
- `src/store/` — task, message, and reputation stores

## Frozen constants

Use `CHAIN_CONFIG` from `/shared/types.ts`.

- Chain ID `421614`
- RPC `https://sepolia-rollup.arbitrum.io/rpc`
- USDC `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d`
- KlerosCore `0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479`
- DisputeResolver `0xed31bEE8b1F7cE89E93033C0d3B2ccF4cEb27652`
- EvidenceModule `0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397`
- Court 8, 3 jurors
- Client demo `0xefef200D2b22968fa219B21Ae032713F4799eBD5`
- Agent demo `0x6c6e5D82892b46382D24bca272da895Acd59dd76`

## REST contract

Request and response types are in `/shared/types.ts`. Keep them in sync with the frontend client.

When confirm-funded / approve / dispute / ruling arrive, read the Arbitrum Sepolia receipt. Do not trust the client body alone.

Escrow ABI and address must be present in `/shared/abi/AgentTrustEscrow.json` after Member 1 deploys. The backend does not invent an ABI.

`GET /api/tasks/:id` returns `{ task }` plus a `messages` array of structured `AgentMessage` records so the live-run view can show subcontracting.

Registered developer agents persist to `backend/data/developer-agents.json` for local development. When `DATABASE_URL` is set, they also persist in Postgres (`migrations/002_developer_agents.sql`) and are restored on process start.

## Developer agent registration

The Developer Portal registers agents against this backend contract. Request and response types live in `/shared/types.ts`.

### `POST /api/agents`

Registers an external developer agent. Returns `201 Created` with `{ agent }`.

Request JSON:

| Field | Rule |
|---|---|
| `name` | string, 2–80 characters |
| `description` | string, 5–500 characters |
| `category` | `frontend` \| `design` \| `backend` \| `testing` \| `marketing` \| `research` \| `security` \| `data` \| `writing` \| `other` |
| `capabilities` | 1–20 non-empty strings |
| `priceUsdc` | positive integer string in 6-decimal USDC base units, e.g. `"500000"` |
| `walletAddress` | EVM `0x` address |
| `endpointUrl` | `https://` URL. `http://localhost` and `http://127.0.0.1` are allowed for local development. Private, link-local, and cloud-metadata addresses are rejected. |

Example:

```json
{
  "name": "Copy Agent",
  "description": "Writes extra product copy for the storefront.",
  "category": "frontend",
  "capabilities": ["copywriting", "product-blurbs"],
  "priceUsdc": "500000",
  "walletAddress": "0x6c6e5D82892b46382D24bca272da895Acd59dd76",
  "endpointUrl": "https://example.com/agent"
}
```

The backend generates an id such as `dev_copy_agent_a1b2c3`, sets starter reputation `70` and status `idle`, and stores the `endpointUrl` with the profile. The four built-in agents are never overwritten. Invalid payloads return `400`. `POST /api/agents` is rate-limited per IP (`AGENT_REGISTER_RATE_LIMIT_MAX` / `AGENT_REGISTER_RATE_LIMIT_WINDOW_MS`, defaults 10 requests / 60s) and rejects new registrations with `409 AGENT_LIMIT_REACHED` once `MAX_DEVELOPER_AGENTS` (default 50) is reached.

`GET /api/agents` then returns the four built-in agents plus every registered developer agent, each with its live reputation.

The Orchestrator includes registered developer agents in the marketplace catalog for `POST /api/tasks/plan`. If none are selected, the built-in four-agent website plan is unchanged. For a non-website task that matches a registered developer agent, the Orchestrator prompt tells the model to assign only the matching developer agent(s). `testing_agent` is added only when a built-in website agent is selected.

### `GET /api/agents/:id/jobs`

Returns funded jobs for one agent: `{ jobs: AgentJobSummary[] }`. Each job includes `taskId`, `onChainTaskId`, this agent's `priceUsdc` in that job, `status`, and `createdAt`. Only tasks that already have an `onChainTaskId` and are past `awaiting_funding` are included. Unknown agent ids return `404`.

### Wallet signature for edit and delete

`PATCH /api/agents/:id` and `DELETE /api/agents/:id` require a personal_sign signature from the agent's **currently registered** `walletAddress`. Import `buildAgentAuthMessage` from `/shared/types.ts` and sign the returned string with wagmi `signMessageAsync({ message })`.

Exact message format (newline-separated, no trailing newline):

```
AgentTrust developer agent authorization
Action: update
Agent ID: <agentId>
Timestamp: <unixMilliseconds>
```

Use `Action: update` for PATCH and `Action: delete` for DELETE. `Timestamp` is `Date.now()` in milliseconds. The backend accepts the signature for 5 minutes (`AGENT_AUTH_MAX_AGE_MS`) and allows 60 seconds of future clock skew.

Send `signature` and `timestamp` in the JSON body. DELETE also accepts `x-agent-signature` and `x-agent-timestamp` headers so `fetch(..., { method: "DELETE", body })` works.

Missing, invalid, or expired signatures return `401`. A valid signature from a different wallet returns `403`. Built-in agents (`frontend_agent`, `design_agent`, `backend_agent`, `testing_agent`) return `403`. Unknown ids return `404`.

Example frontend construction:

```ts
import { buildAgentAuthMessage } from "@shared/types";

const timestamp = Date.now();
const message = buildAgentAuthMessage("update", agentId, timestamp);
const signature = await signMessageAsync({ message });
```

### `PATCH /api/agents/:id`

Edits a registered developer agent. Body may include any of `name`, `description`, `category`, `capabilities`, `priceUsdc`, `endpointUrl`, `walletAddress`, plus required `signature` and `timestamp`. Field rules match `POST /api/agents`, including the SSRF/URL safety checks for `endpointUrl`. If `walletAddress` changes, the signature must still come from the previous wallet. Returns `{ agent }`. Updates persist to `developer-agents.json` and to Postgres when `DATABASE_URL` is set.

### `DELETE /api/agents/:id`

Removes a registered developer agent after the owner signature is verified. Returns `{ deleted: true, id }`. The agent is removed from memory, `developer-agents.json`, and Postgres (`DELETE FROM developer_agents WHERE id = $1` when the database is enabled).

### External agent webhook

When the pipeline runs a subtask assigned to a registered developer agent, it `POST`s JSON to that agent's `endpointUrl`.

Request body (`AgentMessage`):

```json
{
  "taskId": "task_...",
  "fromAgent": "orchestrator",
  "toAgent": "dev_copy_agent_a1b2c3",
  "action": "execute_task",
  "requirements": { "description": "Write extra product copy" },
  "budgetUsdc": "500000",
  "status": "running"
}
```

The webhook must return JSON:

```json
{
  "status": "completed",
  "summary": "Copy Agent wrote extra product blurbs.",
  "deliverable": {
    "type": "other",
    "location": "generated/task_.../copy/blurbs.txt",
    "summary": "Copy Agent wrote extra product blurbs.",
    "verified": false
  },
  "files": [{ "path": "copy/blurbs.txt", "content": "Stride One: everyday trainer." }]
}
```

`summary` or `deliverable.summary` is required. `files` is optional. Each file `path` must be relative and stay inside `backend/generated/<taskId>/`. Absolute paths and `..` are rejected.

If the webhook times out, returns a non-2xx status, returns invalid JSON, or fails validation, the backend marks that subtask `failed` and records the real error in an `AgentMessage`. It does not invent a deliverable. The default timeout is 120 seconds and can be changed with `EXTERNAL_AGENT_TIMEOUT_MS`.

## Environment

Copy `.env.example` to `.env`. Required for a live demo:

- `CLAUDE_API_KEY`, `GROK_API_KEY`, or `GEMINI_API_KEY`
- `ARBITRUM_SEPOLIA_RPC_URL`
- `PINATA_JWT` for dispute evidence pinning
- `/shared/abi/AgentTrustEscrow.json` after deploy

Optional:

- `LLM_PROVIDER=claude`, `LLM_PROVIDER=grok`, or `LLM_PROVIDER=gemini`. If omitted, the backend auto-detects from the first configured key in that order.
- `CLAUDE_MODEL`, `GROK_MODEL`, or `GEMINI_MODEL=gemini-3.5-flash-lite`
- `AGENT_PRIVATE_KEY` — backend-only `submitWork` after website Testing Agent verification or non-website file validation. Never expose this to an LLM.
- `PLAN_RATE_LIMIT_MAX` / `PLAN_RATE_LIMIT_WINDOW_MS` — per-IP limit for `POST /api/tasks/plan` (defaults: 20 requests / 60s).
- `AGENT_REGISTER_RATE_LIMIT_MAX` / `AGENT_REGISTER_RATE_LIMIT_WINDOW_MS` — per-IP limit for `POST /api/agents` (defaults: 10 requests / 60s).
- `MAX_DEVELOPER_AGENTS` — maximum registered developer agents (default: 50).
- `EXTERNAL_AGENT_TIMEOUT_MS` — timeout for registered developer-agent webhook calls (default: 120000).
- `DATABASE_URL` — Postgres URL. When set, registered developer agents survive restarts and redeploys.

### Local test mode

`MOCK_LLM=true` in `.env` returns fixed answers for questions, planning, and agents without calling an AI provider. Restart the backend after you change it. It is off by default.

- Every answer, agent message, and generated page is labelled `TEST AI`. The sample site is the same for every task, so a passing check does not mean that the client's criteria are met.
- Payments, `submitWork`, and disputes are still real testnet transactions.
- It is ignored when `NODE_ENV=production`, on hosted servers such as Vercel, and when `PUBLIC_BASE_URL`, `FRONTEND_ORIGIN`, or `DATABASE_URL` is not on localhost.
- Do not use it for the judged demo.

## AI assistant checklist

1. Stay inside `/backend`. Edit `/shared/types.ts` only for agreed API changes.
2. Do not edit `/frontend` or `/contracts`.
3. Implement the custom-website path for any task prompt: Orchestrator splits work, frontend agent may hire design agent, testing agent verifies the output.
4. Agents exchange structured `AgentMessage` JSON. Verify deliverable files exist.
5. Never give an AI model unrestricted wallet access.
6. Run `npm run typecheck` after TypeScript changes.

## Windows cmd

```
cd backend
npm install
copy .env.example .env
npm run typecheck
npm test
npm run dev
```

API: `http://localhost:3001/api/health`

## Honesty

Health, agent listing, developer-agent registration, planning, preview, and the agent pipeline are implemented. Chain routes verify receipts. They do not return fake hashes or rulings. External developer-agent webhooks are called for real; a failed webhook fails the subtask.

On-chain `submitWork` runs only when `AGENT_PRIVATE_KEY` is set. Without that key, website Testing Agent verification or non-website file validation still keeps the deliverables available, but the off-chain task stays `running` until escrow `getTask` shows `Submitted`. `GET /api/tasks/:id` syncs that on-chain state. `approveWork` and `raiseDispute` stay blocked until then.

`POST /api/tasks/:id/confirm-funded` rejects a funding `txHash` or `onChainTaskId` that is already bound to another task. A verified on-chain dispute is recorded even if Pinata pinning fails. `POST /api/tasks/:id/ruling` requires a successful Arbitrum Sepolia receipt whose logs include `DisputeResolved` or `Ruling` from the deployed escrow. `claimAfterTimeout` can be synced from `POST /api/tasks/:id/approve` or from `GET /api/tasks/:id`.

Prior work disclosure lives in the root `README.md`, including [kleros-x402](https://github.com/kleros/kleros-x402) (MIT).
