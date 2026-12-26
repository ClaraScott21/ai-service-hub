# `/backend` — Member 3

Node.js + Express + TypeScript API, Orchestrator, and agents.

**Owner:** Member 3, including `/shared/types.ts`. Other members and their AI assistants must not edit this folder or the shared types without agreement.

Read `/CLAUDE.md` before changing code.

## What runs now

```
GET  /api/health
GET  /api/agents
POST /api/tasks/plan
POST /api/tasks/:id/confirm-funded
GET  /api/tasks/:id
POST /api/tasks/:id/approve
POST /api/tasks/:id/dispute
POST /api/tasks/:id/ruling
GET  /preview/:taskId/
GET  /preview/:taskId/*
```

`GET /api/agents` returns the four pre-registered agents with live reputation:

- `frontend_agent`
- `design_agent`
- `backend_agent`
- `testing_agent`

All four use the Agent Demo wallet `0x6c6e5D82892b46382D24bca272da895Acd59dd76`.

`POST /api/tasks/plan` calls the configured Claude, Grok, or Gemini API. If no provider key is set, the route returns `503 LLM_NOT_CONFIGURED`. It does not invent a plan.

`POST /api/tasks/:id/confirm-funded` reads the Arbitrum Sepolia receipt and escrow `getTask`. It does not trust the client body alone. After verification it starts the agent pipeline asynchronously.

The pipeline writes a real shoe store under `backend/generated/<taskId>/`. Frontend Agent hires Design Agent with `action: "subcontract_task"` and `hiredBy: "frontend_agent"`. Testing Agent checks that the files exist and that cart/checkout logic works before the task is marked `submitted`.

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

## Environment

Copy `.env.example` to `.env`. Required for a live demo:

- `CLAUDE_API_KEY`, `GROK_API_KEY`, or `GEMINI_API_KEY`
- `ARBITRUM_SEPOLIA_RPC_URL`
- `PINATA_JWT` for dispute evidence pinning
- `/shared/abi/AgentTrustEscrow.json` after deploy

Optional:

- `LLM_PROVIDER=claude`, `LLM_PROVIDER=grok`, or `LLM_PROVIDER=gemini`. If omitted, the backend auto-detects from the first configured key in that order.
- `CLAUDE_MODEL`, `GROK_MODEL`, or `GEMINI_MODEL=gemini-3.5-flash-lite`
- `AGENT_PRIVATE_KEY` — backend-only `submitWork` after Testing Agent verification. Never expose this to an LLM.
- `PLAN_RATE_LIMIT_MAX` / `PLAN_RATE_LIMIT_WINDOW_MS` — per-IP limit for `POST /api/tasks/plan` (defaults: 20 requests / 60s).

## AI assistant checklist

1. Stay inside `/backend`. Edit `/shared/types.ts` only for agreed API changes.
2. Do not edit `/frontend` or `/contracts`.
3. Implement the shoe-store demo path: Orchestrator splits work, frontend agent may hire design agent, testing agent verifies the output.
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

Health, agent listing, planning, preview, and the agent pipeline are implemented. Chain routes verify receipts. They do not return fake hashes or rulings.

On-chain `submitWork` runs only when `AGENT_PRIVATE_KEY` is set. Without that key, Testing Agent verification still keeps the deliverables available, but the off-chain task stays `running` until escrow `getTask` shows `Submitted`. `GET /api/tasks/:id` syncs that on-chain state. `approveWork` and `raiseDispute` stay blocked until then.

`POST /api/tasks/:id/confirm-funded` rejects a funding `txHash` or `onChainTaskId` that is already bound to another task. A verified on-chain dispute is recorded even if Pinata pinning fails. `POST /api/tasks/:id/ruling` requires a successful Arbitrum Sepolia receipt whose logs include `DisputeResolved` or `Ruling` from the deployed escrow. `claimAfterTimeout` can be synced from `POST /api/tasks/:id/approve` or from `GET /api/tasks/:id`.

Prior work disclosure lives in the root `README.md`, including [kleros-x402](https://github.com/kleros/kleros-x402) (MIT).
