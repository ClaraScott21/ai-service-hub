import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeAbiParameters, encodeEventTopics, type Hex } from "viem";
import { HttpError } from "../src/errors";
import {
  assertRulingReceipt,
  loadEscrowArtifact,
  type ReceiptLogLike,
} from "../src/services/chain";
import { EscrowTaskStatus, type Address, type OnChainTask } from "../../shared/types";
import { AGENT, CLIENT, ESCROW } from "./helpers";

const OTHER = "0x2222222222222222222222222222222222222222" as Address;
const KLEROS = "0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479" as Address;

function onChain(overrides: Partial<OnChainTask> = {}): OnChainTask {
  return {
    id: "1",
    client: CLIENT,
    agent: AGENT,
    amount: "6000000",
    acceptanceCriteriaHash: "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    metadataUri: "ipfs://meta",
    deliverableUri: "https://example.test/preview",
    evidenceUri: "ipfs://evidence",
    status: EscrowTaskStatus.Released,
    disputeId: "42",
    ruling: 1,
    disputedBy: CLIENT,
    ...overrides,
  };
}

function encodeLog(
  eventName: "DisputeResolved" | "WorkApproved",
  args: Record<string, unknown>,
  address: Address
): ReceiptLogLike {
  const artifact = loadEscrowArtifact();
  const topics = encodeEventTopics({
    abi: artifact.abi,
    eventName,
    args: args as never,
  }).filter((topic): topic is Hex => typeof topic === "string");

  const data =
    eventName === "DisputeResolved"
      ? encodeAbiParameters([{ type: "uint256" }], [args.ruling as bigint])
      : "0x";

  return { address, data, topics };
}

describe("strict readRuling receipt verification", () => {
  const abi = loadEscrowArtifact().abi;

  it("accepts a successful receipt with DisputeResolved from the escrow", () => {
    assert.doesNotThrow(() =>
      assertRulingReceipt({
        receipt: {
          status: "success",
          to: KLEROS,
          logs: [
            encodeLog(
              "DisputeResolved",
              { taskId: 1n, disputeId: 42n, ruling: 1n },
              ESCROW
            ),
          ],
        },
        abi,
        escrowAddress: ESCROW,
        onChainTaskId: "1",
        disputeId: "42",
        onChain: onChain(),
      })
    );
  });

  it("rejects a ruling event emitted by the wrong contract", () => {
    assert.throws(
      () =>
        assertRulingReceipt({
          receipt: {
            status: "success",
            to: OTHER,
            logs: [
              encodeLog(
                "DisputeResolved",
                { taskId: 1n, disputeId: 42n, ruling: 1n },
                OTHER
              ),
            ],
          },
          abi,
          escrowAddress: ESCROW,
          onChainTaskId: "1",
          disputeId: "42",
          onChain: onChain(),
        }),
      (error: unknown) =>
        error instanceof HttpError && error.code === "RULING_EVENT_MISSING"
    );
  });

  it("rejects a mismatched DisputeResolved taskId", () => {
    assert.throws(
      () =>
        assertRulingReceipt({
          receipt: {
            status: "success",
            to: ESCROW,
            logs: [
              encodeLog(
                "DisputeResolved",
                { taskId: 99n, disputeId: 42n, ruling: 1n },
                ESCROW
              ),
            ],
          },
          abi,
          escrowAddress: ESCROW,
          onChainTaskId: "1",
          disputeId: "42",
          onChain: onChain(),
        }),
      (error: unknown) =>
        error instanceof HttpError && error.code === "ONCHAIN_TASK_MISMATCH"
    );
  });

  it("rejects an unrelated successful receipt with no ruling event", () => {
    assert.throws(
      () =>
        assertRulingReceipt({
          receipt: {
            status: "success",
            to: ESCROW,
            logs: [
              encodeLog("WorkApproved", { taskId: 1n, client: CLIENT }, ESCROW),
            ],
          },
          abi,
          escrowAddress: ESCROW,
          onChainTaskId: "1",
          disputeId: "42",
          onChain: onChain(),
        }),
      (error: unknown) =>
        error instanceof HttpError && error.code === "RULING_EVENT_MISSING"
    );
  });

  it("rejects a DisputeResolved ruling that does not match getTask", () => {
    assert.throws(
      () =>
        assertRulingReceipt({
          receipt: {
            status: "success",
            to: ESCROW,
            logs: [
              encodeLog(
                "DisputeResolved",
                { taskId: 1n, disputeId: 42n, ruling: 2n },
                ESCROW
              ),
            ],
          },
          abi,
          escrowAddress: ESCROW,
          onChainTaskId: "1",
          disputeId: "42",
          onChain: onChain({ ruling: 1 }),
        }),
      (error: unknown) => error instanceof HttpError && error.code === "RULING_MISMATCH"
    );
  });
});
