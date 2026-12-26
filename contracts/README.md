# `/contracts` — Member 1

Hardhat + TypeScript escrow for AgentTrust on Arbitrum Sepolia.

**Owner:** Member 1. Other members and their AI assistants must not edit this folder.

Read `/CLAUDE.md` before changing code.

## What this folder contains

- `contracts/AgentTrustEscrow.sol` — USDC escrow + Kleros V2 arbitrable
- `contracts/interfaces/IKlerosV2.sol` — `IArbitratorV2`, `IArbitrableV2`, `IEvidenceModule`, `IDisputeTemplateRegistry`
- `contracts/mocks/` — local `MockUSDC`, `MockKlerosCore`, `MockEvidenceModule`, and `MockDisputeTemplateRegistry`
- `test/AgentTrustEscrow.test.ts`
- `scripts/deploy.ts` — Arbitrum Sepolia deploy; writes `/shared/abi/AgentTrustEscrow.json`

## Frozen constants

- Chain ID `421614`
- RPC `https://sepolia-rollup.arbitrum.io/rpc`
- USDC `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d`
- KlerosCore `0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479`
- DisputeResolver `0xed31bEE8b1F7cE89E93033C0d3B2ccF4cEb27652`
- EvidenceModule `0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397`
- DisputeTemplateRegistry `0xe763d31Cb096B4bc7294012B78FC7F148324ebcb`
- Court 8, 3 jurors, dispute kit 1
- Extra data: `abi.encode(8, 3, 1)`
- Client demo `0xefef200D2b22968fa219B21Ae032713F4799eBD5`
- Agent demo `0x6c6e5D82892b46382D24bca272da895Acd59dd76`

Arbitration cost is read live from KlerosCore. Never hardcode it.

## Contract API

| Function | Caller | Effect |
|---|---|---|
| `createTask(agent, amount, acceptanceCriteriaHash, metadataUri)` | client | Pull USDC, status Funded, 3-day review window, 1-day `deliveryDeadline`, emit `TaskCreated` |
| `createTaskWithWindow(agent, amount, acceptanceCriteriaHash, metadataUri, reviewWindowSeconds)` | client | Same as `createTask` with a custom review window (`>= 60` seconds). Delivery window stays `DEFAULT_DELIVERY_WINDOW` (1 day) |
| `submitWork(taskId, deliverableUri)` | assigned agent, Funded | Status Submitted, set `reviewDeadline`, emit `WorkSubmitted` and `ReviewWindowStarted` |
| `approveWork(taskId)` | client, Submitted | Pay agent, emit `WorkApproved` and `PaymentReleased` |
| `refundFailedTask(taskId)` | assigned agent, Funded | Agent reports failure before delivery. Refund USDC to the client, status Refunded, emit `PaymentRefunded` and `TaskFailedRefunded` |
| `refundIfUndelivered(taskId)` | client, Funded, after `deliveryDeadline` | Refund USDC to the client if work was never submitted, emit `PaymentRefunded` and `UndeliveredRefunded`. Reverts with `DeliveryWindowNotElapsed` before the deadline |
| `claimAfterTimeout(taskId)` | assigned agent, Submitted, after `reviewDeadline` | Pay agent if the client did not approve or dispute, emit `PaymentReleased` and `TimeoutClaimed` |
| `raiseDispute(taskId, evidenceUri)` payable | client or agent, Submitted | Live fee, `createDispute(2, extraData)`, forward evidence to EvidenceModule, status Disputed, emit `DisputeRaised` and `DisputeRequest` with the registered `templateId` |
| `submitEvidence(taskId, evidenceUri)` | client or agent, Disputed | Forward counter-evidence to EvidenceModule, emit `Evidence` and `CounterEvidenceSubmitted` |
| `rule(disputeID, ruling)` | KlerosCore only | 1 pay agent, 2 refund client, 0 refund client |
| `getArbitrationCost()` | anyone | Live fee in wei |
| `getTask(taskId)` | anyone | Task struct |

Constructor: `AgentTrustEscrow(usdc, klerosCore, evidenceModule, disputeTemplateRegistry)`. The constructor rejects the zero address and registers the AgentTrust `single-select` dispute template on `DisputeTemplateRegistry`, storing the returned `templateId`.

Live Arbitrum Sepolia `EvidenceModule.submitEvidence(uint256 _externalDisputeID, string _evidence)` keys evidence by the `DisputeRequest` external ID. AgentTrustEscrow uses the task ID there, then forwards both `raiseDispute` and `submitEvidence` URIs to the module.

`claimAfterTimeout` reverts while the task is `Disputed`, `Released`, or `Refunded`. Contested funds stay locked until Kleros `rule()`. `submitEvidence` is only for an open dispute; empty URIs, non-parties, and any other status revert.

`refundFailedTask` is the agent-initiated Case 4 path: while the task is still `Funded`, the assigned agent can return the escrowed USDC to the client. `refundIfUndelivered` is the client-initiated Case 4 path: after `deliveryDeadline` (`block.timestamp + 1 days` at funding), the client can reclaim USDC if `submitWork` was never called. Both refunds revert after delivery (`Submitted` or later), for unauthorized callers, and on a second refund.

## AI assistant checklist

1. Stay inside `/contracts`. You may write `/shared/abi/AgentTrustEscrow.json` from the deploy script.
2. Do not edit `/frontend`, `/backend`, or `/shared/types.ts`.
3. Keep OpenZeppelin v5 `SafeERC20` and `ReentrancyGuard`.
4. Keep custom errors and no double payment.
5. Run tests before claiming the escrow works.
6. Do not deploy to mainnet.

## Windows cmd

```
cd contracts
npm install
npm test
copy .env.example .env
notepad .env
npx hardhat run scripts/deploy.ts --network arbitrumSepolia
```

`.env` needs `DEPLOYER_PRIVATE_KEY` (testnet only) and `ARBITRUM_SEPOLIA_RPC_URL`.

## Honesty

Local tests use mocks. A passing `npm test` is not a testnet deployment. After deploy, share the real Arbiscan address. Do not invent a deployed address.

Prior work: Kleros V2 interfaces and the dispute pattern inspired by [kleros-x402](https://github.com/kleros/kleros-x402) (MIT). This escrow is original AgentTrust code.
