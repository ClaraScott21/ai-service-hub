# `/backend` — Member 3

Node.js + Express + TypeScript API, Orchestrator, and agents.

**Owner:** Member 3, including `/shared/types.ts`. Other members and their AI assistants must not edit this folder or the shared types without agreement.

Read `/CLAUDE.md` before changing code.

## What already runs

```
GET /api/health
GET /api/agents
```

`GET /api/agents` returns the four pre-registered agents:

- `frontend_agent`
- `design_agent`
- `backend_agent`
- `testing_agent`

All four use the Agent Demo wallet `0x6c6e5D82892b46382D24bca272da895Acd59dd76`.

These routes are stubbed and return HTTP `501`:

- `POST /api/tasks/plan`
- `POST /api/tasks/:id/confirm-funded`
- `POST /api/tasks/:id/approve`
- `POST /api/tasks/:id/dispute`
- `POST /api/tasks/:id/ruling`

`GET /api/tasks/:id` returns `404` until a real task exists in the in-memory store.

Do not replace a `501` with a fake successful plan, receipt, or ruling.

## Folder map

- `src/index.ts` — Express, CORS, JSON
- `src/routes/` — HTTP routes
- `src/orchestrator/` — decomposition and agent selection (stub)
- `src/agents/` — pre-registered agent registry
- `src/services/` — chain verification helpers
- `src/store/` — in-memory task store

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

Escrow ABI and address will appear in `/shared/abi/AgentTrustEscrow.json` after Member 1 deploys.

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
npm run dev
```

API: `http://localhost:3001/api/health`

## Honesty

Health and agent listing are real starter endpoints. Orchestrator execution, chain verification, and dispute recording are not implemented yet.

Prior work disclosure lives in the root `README.md`, including [kleros-x402](https://github.com/kleros/kleros-x402) (MIT).
