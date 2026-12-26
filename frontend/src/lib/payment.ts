import {
  BaseError,
  erc20Abi,
  keccak256,
  parseEventLogs,
  toBytes,
  TransactionNotFoundError,
  UserRejectedRequestError,
  WaitForTransactionReceiptTimeoutError,
  type AbiEvent,
} from "viem";
import type { Config } from "wagmi";
import { getAccount, getPublicClient, simulateContract, writeContract } from "wagmi/actions";
import type { Address, Hex, TaskRecord } from "@shared/types";
import { CHAIN_CONFIG, TaskStatus } from "@shared/types";
import { api, ApiRequestError } from "../api/client";
import { ESCROW_ABI, ESCROW_ADDRESS, metadataUriFor } from "../config/escrow";
import { freshFees } from "./fees";
import { formatUsdc } from "./format";

const chainId = CHAIN_CONFIG.chainId;
const RECEIPT_TIMEOUT_MS = 90_000;
// The public RPC searches at most 10 million blocks at once (about 4 weeks here).
const SEARCH_BLOCKS = 9_900_000n;
// Older plans could have a payment outside that search, so they cannot be paid.
const MAX_PLAN_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type PaymentStep = "checking" | "approving" | "creating" | "confirming";

export interface PaymentProgress {
  step: PaymentStep | null;
  approveTx?: Hex;
  createTx?: Hex;
}

const storageKey = (taskId: string) => `agenttrust.createTx.${taskId}`;

/** The payment hash is kept after a refresh, so the client never has to pay twice. */
export function readSavedCreateTx(taskId: string): Hex | undefined {
  try {
    return (localStorage.getItem(storageKey(taskId)) as Hex | null) ?? undefined;
  } catch {
    return undefined;
  }
}

function saveCreateTx(taskId: string, hash: Hex | undefined) {
  try {
    if (hash) localStorage.setItem(storageKey(taskId), hash);
    else localStorage.removeItem(storageKey(taskId));
  } catch {
    // Storage can be blocked. The on-chain search below still finds the payment.
  }
}

function publicClient(config: Config) {
  const client = getPublicClient(config, { chainId });
  if (!client) throw new Error("No connection to Arbitrum Sepolia.");
  return client;
}

interface TaskCreatedArgs {
  taskId: bigint;
  metadataUri: string;
}

/** Looks in the escrow's own history for a payment for this task. */
async function findPaymentOnChain(config: Config, task: TaskRecord): Promise<Hex | undefined> {
  const event = ESCROW_ABI.find(
    (item): item is AbiEvent => item.type === "event" && item.name === "TaskCreated"
  );
  if (!event) throw new Error("The escrow ABI has no TaskCreated event.");
  const client = publicClient(config);
  const latest = await client.getBlockNumber({ cacheTime: 0 });
  const logs = await client.getLogs({
    address: ESCROW_ADDRESS,
    event,
    args: { client: task.clientWallet },
    fromBlock: latest > SEARCH_BLOCKS ? latest - SEARCH_BLOCKS : 0n,
    toBlock: "latest",
  });
  // Match the task ID, not the full link. The web address in the link can be different
  // if the client paid on another address of this app.
  const linkEnd = `/preview/${task.id}/`;
  return logs.find((log) => {
    const { metadataUri } = log.args as unknown as TaskCreatedArgs;
    return metadataUri.endsWith(linkEnd) || metadataUri === metadataUriFor(task);
  })?.transactionHash;
}

async function approveUsdc(
  config: Config,
  owner: Address,
  amount: bigint,
  onApproveTx: (hash: Hex) => void
) {
  const client = publicClient(config);
  const readAllowance = () =>
    client.readContract({
      address: CHAIN_CONFIG.usdcAddress,
      abi: erc20Abi,
      functionName: "allowance",
      args: [owner, ESCROW_ADDRESS],
    });
  if ((await readAllowance()) >= amount) return;

  const hash = await writeContract(config, {
    chainId,
    account: owner,
    address: CHAIN_CONFIG.usdcAddress,
    abi: erc20Abi,
    functionName: "approve",
    args: [ESCROW_ADDRESS, amount],
    ...(await freshFees(client)),
  });
  onApproveTx(hash);
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: RECEIPT_TIMEOUT_MS });
  onApproveTx(receipt.transactionHash);
  if (receipt.status !== "success") throw new Error("The USDC approval failed on-chain.");

  // A public RPC can be a moment behind, so give the new allowance time to show.
  for (let attempt = 0; attempt < 6; attempt++) {
    if ((await readAllowance()) >= amount) return;
    await sleep(1500);
  }
  throw new Error(
    `The escrow is still not allowed to use ${formatUsdc(amount)}. Try again and do not lower the amount in your wallet.`
  );
}

async function confirmWithBackend(
  task: TaskRecord,
  txHash: Hex,
  onChainTaskId: string
): Promise<TaskRecord> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await api.confirmFunded(task.id, {
        txHash,
        escrowAddress: ESCROW_ADDRESS,
        onChainTaskId,
      });
      return response.task;
    } catch (error) {
      // The backend may have saved the payment even if its answer was lost.
      const saved = await api.getTask(task.id).catch(() => null);
      if (saved?.task.fundTxHash?.toLowerCase() === txHash.toLowerCase()) return saved.task;
      const isBehind = error instanceof ApiRequestError && error.code === "TX_NOT_FOUND";
      if (!isBehind || attempt >= 3) throw error;
      await sleep(2000);
    }
  }
}

/**
 * approve USDC -> createTask -> confirm-funded.
 * Safe to run again: it first looks for a payment that was already sent.
 */
export async function payForTask({
  config,
  task,
  isFinalListAccepted,
  onProgress,
}: {
  config: Config;
  task: TaskRecord;
  isFinalListAccepted: boolean;
  onProgress: (change: Partial<PaymentProgress>) => void;
}): Promise<TaskRecord> {
  onProgress({ step: "checking" });
  const client = publicClient(config);

  const setCreateTx = (hash: Hex | undefined) => {
    saveCreateTx(task.id, hash);
    onProgress({ createTx: hash });
  };

  let createTx = readSavedCreateTx(task.id) ?? (await findPaymentOnChain(config, task));

  if (!createTx) {
    if (!isFinalListAccepted) throw new Error("Accept the final list before you pay.");
    if (task.status !== TaskStatus.AwaitingFunding && task.status !== TaskStatus.Planned) {
      throw new Error(`This task cannot be paid. Its status is "${task.status}".`);
    }
    if (!(Date.now() - Date.parse(task.createdAt) < MAX_PLAN_AGE_MS)) {
      throw new Error("This plan is too old to pay safely. Make a new plan.");
    }
    if (!task.quotedPriceUsdc || !task.acceptanceCriteriaHash) {
      throw new Error("The plan has no price or no criteria hash. Make a new plan.");
    }
    // The hash must match the exact list on screen (same method as backend/src/hash.ts).
    if (keccak256(toBytes(task.acceptanceCriteria)) !== task.acceptanceCriteriaHash.toLowerCase()) {
      throw new Error("The criteria hash does not match the list on screen. Do not pay.");
    }
    const account = getAccount(config);
    if (account.address?.toLowerCase() !== task.clientWallet.toLowerCase()) {
      throw new Error("Connect the wallet that made this plan.");
    }
    if (account.chainId !== chainId) {
      throw new Error("Switch your wallet to Arbitrum Sepolia first.");
    }

    const amount = BigInt(task.quotedPriceUsdc);
    const [usdcBalance, ethBalance] = await Promise.all([
      client.readContract({
        address: CHAIN_CONFIG.usdcAddress,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [task.clientWallet],
      }),
      client.getBalance({ address: task.clientWallet }),
    ]);
    if (usdcBalance < amount) {
      throw new Error(
        `Not enough USDC. You need ${formatUsdc(amount)}, but you have ${formatUsdc(usdcBalance)}.`
      );
    }
    if (ethBalance === 0n) throw new Error("You need some Arbitrum Sepolia ETH for gas.");

    onProgress({ step: "approving" });
    await approveUsdc(config, task.clientWallet, amount, (approveTx) => onProgress({ approveTx }));

    onProgress({ step: "creating" });
    const createTask = {
      chainId,
      account: task.clientWallet,
      address: ESCROW_ADDRESS,
      abi: ESCROW_ABI,
      functionName: "createTask",
      args: [
        CHAIN_CONFIG.demoWallets.agent,
        amount,
        task.acceptanceCriteriaHash,
        metadataUriFor(task),
      ],
    } as const;
    // Finds contract errors before the wallet asks the client to pay.
    await simulateContract(config, createTask);
    createTx = await writeContract(config, { ...createTask, ...(await freshFees(client)) });
  }

  setCreateTx(createTx);
  onProgress({ step: "confirming" });

  let receipt;
  try {
    receipt = await client.waitForTransactionReceipt({
      hash: createTx,
      timeout: RECEIPT_TIMEOUT_MS,
    });
  } catch (error) {
    if (!(error instanceof WaitForTransactionReceiptTimeoutError)) throw error;
    const isUnknown = await client.getTransaction({ hash: createTx }).then(
      () => false,
      (reason) => reason instanceof TransactionNotFoundError
    );
    if (!isUnknown) {
      throw new Error("The payment is still waiting on the network. Check again soon.");
    }
    // Perhaps the wallet replaced it (speed up) with a payment under another hash.
    const replacement = await findPaymentOnChain(config, task);
    setCreateTx(replacement);
    throw new Error(
      replacement
        ? "Your wallet replaced the payment. The new one was found. Check again."
        : "The network does not know this payment. If your wallet shows it as pending, cancel it there before you pay again."
    );
  }

  if (receipt.status !== "success") {
    setCreateTx(undefined);
    throw new Error("The payment failed on-chain. No USDC moved. You can try again.");
  }

  const [created] = parseEventLogs({
    abi: ESCROW_ABI,
    eventName: "TaskCreated",
    logs: receipt.logs.filter((log) => log.address.toLowerCase() === ESCROW_ADDRESS.toLowerCase()),
  });
  if (!created) {
    setCreateTx(undefined);
    throw new Error("The payment was cancelled or replaced in your wallet. No task was funded.");
  }

  setCreateTx(receipt.transactionHash);
  const { taskId } = (created as unknown as { args: TaskCreatedArgs }).args;
  return confirmWithBackend(task, receipt.transactionHash, taskId.toString());
}

export function paymentErrorText(error: unknown): string {
  if (error instanceof ApiRequestError) return `${error.message} (${error.code})`;
  if (error instanceof BaseError) {
    if (error.walk((cause) => cause instanceof UserRejectedRequestError)) {
      return "You rejected the request in your wallet.";
    }
    return error.shortMessage;
  }
  return error instanceof Error ? error.message : String(error);
}
