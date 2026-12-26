# `/frontend` — Member 2

Vite + React + TypeScript + Tailwind CSS + wagmi + viem.

**Owner:** Member 2. Other members and their AI assistants must not edit this folder.

Read `/CLAUDE.md` before changing code.

## What already runs

The starter installs and typechecks. It is not the finished product.

- `src/config/wagmi.ts` — Arbitrum Sepolia, chain 421614, injected MetaMask
- `src/api/client.ts` — typed REST client for every `/shared/types.ts` endpoint
- Four view shells: `MarketplaceCreateTask`, `LiveAgentRun`, `ResultPreview`, `DisputeProof`
- Wallet connect in the header

`GET /api/agents` is live on the backend starter. Other task routes currently return `501` until Member 3 implements them. Show that error. Do not fill the UI with fake plans or fake tx hashes.

## Frozen constants

Import `CHAIN_CONFIG` from `@shared/types`.

- Chain ID `421614`
- USDC `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d`
- KlerosCore `0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479`
- Court 8, 3 jurors
- Client demo `0xefef200D2b22968fa219B21Ae032713F4799eBD5`
- Agent demo `0x6c6e5D82892b46382D24bca272da895Acd59dd76`

Read the arbitration fee from the escrow. Never hardcode it.

Escrow address: `VITE_ESCROW_ADDRESS` or `/shared/abi/AgentTrustEscrow.json` after Member 1 deploys.

## REST endpoints the UI must use

- `GET /api/agents`
- `POST /api/tasks/plan`
- `POST /api/tasks/:id/confirm-funded`
- `GET /api/tasks/:id`
- `POST /api/tasks/:id/approve`
- `POST /api/tasks/:id/dispute`
- `POST /api/tasks/:id/ruling`

On-chain writes go through wagmi/viem to `AgentTrustEscrow` and USDC. After a mined tx, send the real hash to the backend.

## AI assistant checklist

1. Stay inside `/frontend`.
2. Do not edit `/contracts`, `/backend`, or `/shared/types.ts`.
3. Do not mock a completed shoe-store, a Kleros ruling, or a payment.
4. Keep MetaMask on Arbitrum Sepolia.
5. Never put a private key in `VITE_*`.
6. Run `npm run typecheck` after TypeScript changes.

## Windows cmd

Start the backend first (`cd backend` then `npm run dev`). Then:

```
cd frontend
npm install
copy .env.example .env
npm run typecheck
npm run dev
```

Open `http://localhost:5173`.

## Honesty

This folder currently ships starter shells. Label unfinished views as unfinished until they use real API and chain data.

Prior work disclosure lives in the root `README.md`, including [kleros-x402](https://github.com/kleros/kleros-x402) (MIT).
