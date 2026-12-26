# AgentTrust — instructions for AI coding assistants

Read this file before writing code. Also read the README in the folder you are assigned.

This is ETHChiangmai '26 AgentTrust: PayFi & RWA main track plus the Kleros "Build the AI Economy" add-on. Judges need a working demo: real testnet USDC escrow and a real Kleros V2 ruling that moves the money.

## Strict folder ownership

| Member | Owns | Must not edit |
|---|---|---|
| Member 1 | `/contracts` | `/frontend`, `/backend` |
| Member 2 | `/frontend` | `/contracts`, `/backend` |
| Member 3 | `/backend` and `/shared/types.ts` | `/contracts`, `/frontend` |

Rules:

1. Never overwrite another member's folder.
2. `/shared/types.ts` is frozen after the bootstrap unless the team agrees a change. Member 3 owns later edits.
3. `/shared/abi/AgentTrustEscrow.json` is written by Member 1's deploy script. Other members may read it. They must not invent an ABI.
4. If you need a type, event, or endpoint that does not exist, stop and ask the owning member. Do not duplicate types in your folder.
5. Do not "helpfully" refactor another member's code.

## Frozen stack constants

Do not change these without a team decision.

- Network: Arbitrum Sepolia, chainId `421614`
- RPC: `https://sepolia-rollup.arbitrum.io/rpc`
- Explorer: `https://sepolia.arbiscan.io`
- USDC: `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d` (6 decimals)
- KlerosCore: `0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479`
- DisputeResolver: `0xed31bEE8b1F7cE89E93033C0d3B2ccF4cEb27652`
- EvidenceModule: `0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397`
- Court: Agentic Commerce Court, courtId `8`, minJurors `3`, disputeKitId `1`
- Extra data: `abi.encode(uint256 courtId, uint256 minJurors, uint256 disputeKitId)`
- Client demo wallet: `0xefef200D2b22968fa219B21Ae032713F4799eBD5`
- Agent demo wallet: `0x6c6e5D82892b46382D24bca272da895Acd59dd76`
- Arbitration fee: read live from KlerosCore. Never hardcode it.

REST contract: `/shared/types.ts`.

| Method | Path |
|---|---|
| GET | `/api/health` |
| GET | `/api/agents` |
| POST | `/api/tasks/plan` |
| POST | `/api/tasks/:id/confirm-funded` |
| GET | `/api/tasks/:id` |
| POST | `/api/tasks/:id/approve` |
| POST | `/api/tasks/:id/dispute` |
| POST | `/api/tasks/:id/ruling` |

USDC amounts in JSON are strings in 6-decimal base units.

## Honesty Gate

- Do not fake features, data, agent output, transaction hashes, or Kleros rulings.
- Escrow payments are real Arbitrum Sepolia USDC.
- Disputes are real Kleros V2 cases. A simulated ruling is not enough.
- Label stubs as stubs. A `501` is better than a fake success.
- Testnets only. Never commit private keys or put secrets in frontend env vars.
- Disclose prior work: pattern inspiration from [kleros-x402](https://github.com/kleros/kleros-x402) (MIT). Do not copy that repo's contracts or claim its deployments as ours.

## Windows cmd commands

Use Command Prompt syntax. Do not emit bash-only `./script.sh`, `export FOO=bar`, or PowerShell `$env:FOO`.

```
copy .env.example .env
npm install
npm test
npm run dev
npx hardhat run scripts/deploy.ts --network arbitrumSepolia
```

---

## Member 1 AI — `/contracts`

### Build

- Keep `AgentTrustEscrow` matching the functions in `contracts/README.md`.
- Keep Hardhat tests passing: `npm test` in `/contracts`.
- Deploy only to Arbitrum Sepolia with `.env` `DEPLOYER_PRIVATE_KEY` and `ARBITRUM_SEPOLIA_RPC_URL`.
- After deploy, write address + ABI to `/shared/abi/AgentTrustEscrow.json`.

### Inputs

- USDC, KlerosCore, EvidenceModule addresses above
- Client and agent wallets
- Live `arbitrationCost(arbitratorExtraData)`

### Outputs

- Passing tests
- Deployed escrow address and Arbiscan link
- `/shared/abi/AgentTrustEscrow.json`

### Do not

- Hardcode the arbitration fee
- Switch network or payment token
- Edit `/frontend` or `/backend`
- Mark a dispute resolved without a Kleros `rule()` call

---

## Member 2 AI — `/frontend`

### Build

Work only in `/frontend`. The starter already runs:

```
cd frontend
npm install
copy .env.example .env
npm run dev
```

Implement the four views against real backend + chain data:

1. `MarketplaceCreateTask` — list agents from `GET /api/agents`, plan a task, then have the client call USDC `approve` + escrow `createTask`.
2. `LiveAgentRun` — poll `GET /api/tasks/:id` and show real subtask status.
3. `ResultPreview` — preview a verified deliverable; client `approveWork` on-chain.
4. `DisputeProof` — `raiseDispute` with live fee, then show Arbiscan + Kleros case links.

Use `src/api/client.ts` and `src/config/wagmi.ts`. Import types from `@shared/types`. After Member 1 deploys, read the escrow address from `/shared/abi/AgentTrustEscrow.json` or `VITE_ESCROW_ADDRESS`.

### Inputs

- Backend at `VITE_API_BASE_URL` (default `http://localhost:3001`)
- Arbitrum Sepolia wallet on chain 421614
- Shared types and escrow ABI

### Outputs

- UI that can fund, preview, approve, and dispute using real transactions
- Visible tx hashes and Kleros case links from chain data

### Do not

- Invent agents, task results, or rulings
- Put private keys in Vite env
- Edit `/contracts` or `/backend`
- Hardcode the arbitration fee

---

## Member 3 AI — `/backend` and `/shared/types.ts`

### Build

Work in `/backend`. Edit `/shared/types.ts` only when the API contract must change, and tell the other members.

Starter already runs:

```
cd backend
npm install
copy .env.example .env
npm run dev
```

Working now: `GET /api/health`, `GET /api/agents` (four agents, Agent Demo wallet).

Implement, without fake success:

- Orchestrator in `src/orchestrator/`: decompose the shoe-store demo task, pick agents, allow frontend_agent to hire design_agent
- Agent runners in `src/agents/`: structured `AgentMessage` JSON, real deliverables, verification
- `POST /api/tasks/plan`
- `POST /api/tasks/:id/confirm-funded` — verify the Arbitrum Sepolia receipt
- `GET /api/tasks/:id`
- `POST /api/tasks/:id/approve` — verify `approveWork`
- `POST /api/tasks/:id/dispute` — verify `raiseDispute`
- `POST /api/tasks/:id/ruling` — read the ruling from chain

### Inputs

- `/shared/types.ts`
- Escrow ABI/address from `/shared/abi/AgentTrustEscrow.json` after deploy
- RPC `ARBITRUM_SEPOLIA_RPC_URL`

### Outputs

- JSON matching the shared response types
- Task records that follow on-chain state

### Do not

- Trust a client-supplied tx hash without reading the receipt
- Return a made-up Orchestrator plan as if agents already ran
- Edit `/frontend` or `/contracts`
- Change frozen chain addresses in `/shared/types.ts` unless the team decides

## After you write code

Report files changed, commands run, test or typecheck output, and what is still stubbed. Do not say a flow works unless you ran it.
