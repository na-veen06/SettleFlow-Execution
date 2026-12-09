import {
  isAddressEqual,
  type Hex,
} from "viem";

import {
  UserOperationReceiptNotFoundError,
} from "viem/account-abstraction";

import { bundlerClient } from "../clients/bundlerClient.js";
import { publicClient } from "../clients/publicClient.js";
import { addresses } from "../contracts/addresses.js";

import {
  findOperationTransaction,
  recoverOperationReceipt,
} from "./recovery.js";

export async function getOperationReceipt(
  userOpHash: Hex,
) {
  try {
    const receipt =
      await bundlerClient.getUserOperationReceipt({
        hash: userOpHash,
      });

    if (
      receipt.userOpHash.toLowerCase() !==
      userOpHash.toLowerCase()
    ) {
      throw new Error("Unexpected receipt hash");
    }

    if (
      !isAddressEqual(
        receipt.sender,
        addresses.smartAccount,
      )
    ) {
      throw new Error("Unexpected receipt sender");
    }

    if (
      !isAddressEqual(
        receipt.entryPoint,
        addresses.entryPoint,
      )
    ) {
      throw new Error("Unexpected receipt EntryPoint");
    }

    return receipt;
  } catch (error) {
    if (
      error instanceof UserOperationReceiptNotFoundError
    ) {
      return null;
    }

    throw error;
  }
}

export type BundlerOperationReceipt = NonNullable<
  Awaited<ReturnType<typeof getOperationReceipt>>
>;

export type RecoveredOperationReceipt = Awaited<
  ReturnType<typeof recoverOperationReceipt>
>;

export type OperationReceipt =
  | BundlerOperationReceipt
  | RecoveredOperationReceipt;

export type ExecutionResult =
  | {
      status: "success";
      userOpHash: Hex;
      receipt: OperationReceipt;
    }
  | {
      status: "reverted";
      userOpHash: Hex;
      receipt: OperationReceipt;
    }
  | {
      status: "pending";
      userOpHash: Hex;
    };

export async function waitForOperationReceipt(
  userOpHash: Hex,
  timeoutMs = 120_000,
  pollingIntervalMs = 5_000,
  fromBlock?: bigint,
): Promise<ExecutionResult> {
  const deadline = Date.now() + timeoutMs;

  let nextBlock = fromBlock;

  while (Date.now() < deadline) {
    let receipt: OperationReceipt | null = null;

    try {
      receipt = await getOperationReceipt(userOpHash);
    } catch (error) {
      if (nextBlock === undefined) {
        throw error;
      }

      console.warn(
        "Bundler receipt unavailable; checking blockchain",
      );
    }

    if (!receipt && nextBlock !== undefined) {
      const latestBlock =
        await publicClient.getBlockNumber();

      if (latestBlock >= nextBlock) {
        const transactionHash =
          await findOperationTransaction(
            userOpHash,
            nextBlock,
            latestBlock,
          );

        if (transactionHash) {
          receipt = await recoverOperationReceipt(
            userOpHash,
            transactionHash,
          );
        } else {
          nextBlock = latestBlock + 1n;
        }
      }
    }

    if (receipt) {
      return {
        status:
          receipt.success &&
          receipt.receipt.status === "success"
            ? "success"
            : "reverted",

        userOpHash,
        receipt,
      };
    }

    const remaining = deadline - Date.now();

    if (remaining <= 0) {
      break;
    }

    await new Promise<void>((resolve) => {
      setTimeout(
        resolve,
        Math.min(pollingIntervalMs, remaining),
      );
    });
  }

  return {
    status: "pending",
    userOpHash,
  };
}