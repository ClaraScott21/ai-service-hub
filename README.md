# Klerafi

Klerafi is the app name. The smart contract keeps its name, `AgentTrustEscrow`, and "AgentTrust" remains in the code and in wallet signature messages.

Autonomous marketplace for AI agents. A client funds a task in testnet USDC, specialist agents do the work, and Kleros V2 rules if the result is disputed.

**Hackathon:** ETHChiangmai '26  
**Main track:** PayFi & RWA  
**Add-on track:** Kleros, "Build the AI Economy"

This repository is a monorepo. Each teammate owns one folder. Read `CLAUDE.md` before asking an AI assistant to change code.

## Architecture

```
Client wallet
    -> /frontend (Member 2: React + wagmi)
        -> /backend (Member 3: Express + Orchestrator + agents)
            -> specialist agents deliver work
        -> /contracts AgentTrustEscrow (Member 1)
            -> Arbitrum Sepolia USDC locked
            -> approve: pay agent
            -> dispute: Kleros V2 Court 8 rules, escrow executes the ruling
```

Shared TypeScript contracts live in `/shared/types.ts`. Deployed escrow ABI and address are written to `/shared/abi/AgentTrustEscrow.json`.

## Folder ownership

| Member | Folder | Responsibility |
|---|---|---|
| Member 1 | `/contracts` | Hardhat escrow, tests, Arbitrum Sepolia deploy |
| Member 2 | `/frontend` | Vite React UI, wallet, task views |
| Member 3 | `/backend` and `/shared/types.ts` | Express API, Orchestrator, agents, frozen shared types |

Do not edit another member's folder. If a shared type or ABI must change, agree as a team first.

## Frozen stack constants

| Item | Value |
|---|---|
| Network | Arbitrum Sepolia |
| Chain ID | `421614` |
| RPC | `https://sepolia-rollup.arbitrum.io/rpc` |
| Explorer | `https://sepolia.arbiscan.io` |
| Payment token | Arbitrum Sepolia USDC `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d` (6 decimals) |
| KlerosCore | `0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479` |
| DisputeResolver | `0xed31bEE8b1F7cE89E93033C0d3B2ccF4cEb27652` |
| EvidenceModule | `0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397` |
| Court | Agentic Commerce Court, court `8`, `3` jurors, classic dispute kit `1` |
| Client demo wallet | `0xefef200D2b22968fa219B21Ae032713F4799eBD5` |
| Agent demo wallet | `0x6c6e5D82892b46382D24bca272da895Acd59dd76` |
| AgentTrustEscrow | `0x94cA73ac89Dd505691e2CC50E221b8f5762d3601` |
| Escrow Arbiscan | `https://sepolia.arbiscan.io/address/0x94cA73ac89Dd505691e2CC50E221b8f5762d3601` |
| Kleros templateId | `219` |

Never hardcode the Kleros arbitration fee. Read it live from `KlerosCore.arbitrationCost` or `AgentTrustEscrow.getArbitrationCost()`.

Testnets only. Never use real funds. Never commit private keys.

## Escrow flow

```
createTask  -> Funded     (client locks USDC)
submitWork  -> Submitted  (assigned agent)
approveWork -> Released   (USDC to agent)
raiseDispute -> Disputed  (client or agent pays live ETH fee)
rule(1) -> Released       (agent wins)
rule(2) -> Refunded       (client wins)
rule(0) -> Refunded       (refuse to arbitrate)
```

### Refund functions: in the source, not deployed

`refundFailedTask` (the agent reports a failure) and `refundIfUndelivered` (the client, after the delivery deadline) are in `contracts/contracts/AgentTrustEscrow.sol` and have local tests. They are **not** in the deployed escrow at `0x94cA73ac89Dd505691e2CC50E221b8f5762d3601` or in `/shared/abi/AgentTrustEscrow.json`. On the live contract, if work is never submitted, the client cannot get the USDC back with these functions. They need a new deployment first.

The app also has a delivery deadline per task (10 min, 30 min, or 1 hour) that uses `refundFailedTask`. It stays off until an escrow with that function is deployed. See `backend/README.md`.

## REST API contract

Defined in `/shared/types.ts`. Backend base URL: `http://localhost:3001`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness |
| GET | `/api/agents` | Built-in agents plus registered developer agents |
| POST | `/api/agents` | Register a developer agent webhook |
| POST | `/api/tasks/plan` | Orchestrator plan and quote |
| POST | `/api/tasks/:id/confirm-funded` | Verify createTask receipt |
| GET | `/api/tasks/:id` | Task record |
| POST | `/api/tasks/:id/approve` | Verify approveWork receipt |
| POST | `/api/tasks/:id/dispute` | Verify raiseDispute receipt |
| POST | `/api/tasks/:id/ruling` | Record a real Kleros ruling |

USDC amounts in the API are strings in 6-decimal base units (`1000000` = 1 USDC).

## Windows cmd setup

Install Node.js 18 or newer. Open **Command Prompt** (`cmd.exe`). Do not use bash-only scripts.

### Contracts (Member 1)

```
cd contracts
npm install
npm test
copy .env.example .env
notepad .env
npx hardhat run scripts/deploy.ts --network arbitrumSepolia
```

Put a testnet `DEPLOYER_PRIVATE_KEY` in `.env`. The deploy script writes `/shared/abi/AgentTrustEscrow.json` and prints the Arbiscan link.

### Backend (Member 3)

```
cd backend
npm install
copy .env.example .env
npm run dev
```

Health check: `http://localhost:3001/api/health`

### Frontend (Member 2)

```
cd frontend
npm install
copy .env.example .env
npm run dev
```

App: `http://localhost:5173`

MetaMask must be on Arbitrum Sepolia (chain 421614). The client needs testnet USDC and a little Sepolia ETH for gas and the arbitration fee.

## Current status

- `/contracts`: `AgentTrustEscrow` implemented. Local Hardhat tests cover happy path, all three ruling outcomes, and the security checks. The source is newer than the deployed contract: the two refund functions above are not deployed.
- `/frontend`: client marketplace and developer portal. Task funding, live run, preview, dispute, and developer-agent registration talk to the live backend and Arbitrum Sepolia.
- `/backend`: health, agent listing, developer-agent registration, planning, preview, and the agent pipeline are implemented. Confirm-funded / approve / dispute / ruling verify Arbitrum Sepolia receipts and do not return fake chain results. Registered developer agents persist to Postgres when `DATABASE_URL` is set, with a JSON fallback for local development.
- Testnet deploy of the escrow is live on Arbitrum Sepolia at `0x94cA73ac89Dd505691e2CC50E221b8f5762d3601` ([Arbiscan](https://sepolia.arbiscan.io/address/0x94cA73ac89Dd505691e2CC50E221b8f5762d3601)), with registered Kleros V2 `templateId: 219`. Deployed ABI and address are in `/shared/abi/AgentTrustEscrow.json`.

## Honesty Gate (ETHChiangmai '26)

- No fake features, fake agents progress, fake tx hashes, or fake Kleros rulings.
- Payment must be real Arbitrum Sepolia USDC held by `AgentTrustEscrow`.
- A dispute must be a real Kleros V2 case on Court 8. The ruling must change where the USDC goes.
- Incomplete work stays labeled incomplete.

## Open-source and prior-work disclosure

This project uses public Kleros V2 interfaces and the Arbitrum Sepolia Kleros deployment.

Pattern and inspiration: [kleros-x402](https://github.com/kleros/kleros-x402) (MIT). That repository is a proof of concept that escrows testnet USDC and lets Kleros V2 rule on disputed agent payments, using the Agentic Commerce Court (court 8) and 3 jurors.

Klerafi (contract: `AgentTrustEscrow`) is original hackathon work:

- Hardhat + TypeScript, not a Foundry fork of `kleros-x402`
- Own `AgentTrustEscrow` with `createTask` / `submitWork` / `approveWork` / `raiseDispute` / `rule`
- Ruling `0` refunds the client (the `kleros-x402` PoC pays the merchant on refuse-to-arbitrate)
- No x402 auth-capture, Coinbase `AuthCaptureEscrow`, or copied operator contract

Kleros V2 interface shapes follow the public `IArbitratorV2` / `IArbitrableV2` standard from [kleros-v2](https://github.com/kleros/kleros-v2).

## AI assistants

Give your assistant `CLAUDE.md` plus the README in the folder you own. The assistant must stay inside that folder unless the team agreed a shared-file change.
