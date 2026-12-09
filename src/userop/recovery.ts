import {
  isAddressEqual,
  parseEventLogs,
  zeroAddress,
  type Hex,
} from "viem";

import { publicClient } from "../clients/publicClient.js";
import { addresses } from "../contracts/addresses.js";
import { entryPointAbi } from "../contracts/abis.js";

export async function recoverOperationReceipt(
  userOpHash: Hex,
  transactionHash: Hex,
) {
  const receipt =
    await publicClient.getTransactionReceipt({
      hash: transactionHash,
    });

  if (receipt.status !== "success") {
    throw new Error(
      "EntryPoint transaction reverted",
    );
  }

  const entryPointLogs = receipt.logs.filter(
    (log) =>
      isAddressEqual(
        log.address,
        addresses.entryPoint,
      ),
  );

  const events = parseEventLogs({
    abi: entryPointAbi,
    eventName: "UserOperationEvent",
    logs: entryPointLogs,
    strict: true,
  });

  const event = events.find(
    (item) =>
      item.args.userOpHash.toLowerCase() ===
      userOpHash.toLowerCase(),
  );

  if (!event) {
    throw new Error(
      "Expected UserOperationEvent not found",
    );
  }

  if (
    !isAddressEqual(
      event.args.sender,
      addresses.smartAccount,
    )
  ) {
    throw new Error("Unexpected UserOperation sender");
  }

  if (
    !isAddressEqual(
      event.args.paymaster,
      zeroAddress,
    )
  ) {
    throw new Error("Unexpected UserOperation paymaster");
  }

  // Identify the execution log boundaries.
  // A single EntryPoint transaction can contain
  // multiple UserOperations.

  const beforeExecutionTopic =
    "0xbb47ee3e183a558b1a2ff0874b079f3fc5478b7454eacf2bfc5af2ff5878f972";

  const beforeExecution = entryPointLogs.find(
    (log) => log.topics[0] === beforeExecutionTopic,
  );

  if (!beforeExecution) {
    throw new Error("BeforeExecution event not found");
  }

  const endIndex = event.logIndex;

  let startIndex = beforeExecution.logIndex;

  for (const previous of events) {
    if (
      previous.logIndex < endIndex &&
      previous.logIndex > startIndex
    ) {
      startIndex = previous.logIndex;
    }
  }

  const operationLogs = receipt.logs.filter(
    (log) =>
      log.logIndex > startIndex &&
      log.logIndex <= endIndex,
  );

  return {
    userOpHash: event.args.userOpHash,
    sender: event.args.sender,
    nonce: event.args.nonce,
    paymaster: event.args.paymaster,
    entryPoint: addresses.entryPoint,
    success: event.args.success,
    actualGasCost: event.args.actualGasCost,
    actualGasUsed: event.args.actualGasUsed,
    logs: operationLogs,
    receipt,
  };
}

const MAX_LOG_BLOCK_RANGE = 1000n;

export async function findOperationTransaction(
  userOpHash: Hex,
  fromBlock: bigint,
  toBlock: bigint,
): Promise<Hex | null> {
  if (fromBlock > toBlock) {
    throw new Error("Invalid block range");
  }

  let currentBlock = fromBlock;

  while (currentBlock <= toBlock) {
    const proposedEnd =
      currentBlock + MAX_LOG_BLOCK_RANGE - 1n;

    const endBlock =
      proposedEnd < toBlock
        ? proposedEnd
        : toBlock;

    const logs = await publicClient.getContractEvents({
      address: addresses.entryPoint,
      abi: entryPointAbi,
      eventName: "UserOperationEvent",

      args: {
        userOpHash,
        sender: addresses.smartAccount,
      },

      fromBlock: currentBlock,
      toBlock: endBlock,
      strict: true,
    });

    if (logs.length > 1) {
      throw new Error(
        "Multiple matching UserOperation events found",
      );
    }

    if (logs.length === 1) {
      const transactionHash = logs[0]?.transactionHash;

      if (!transactionHash) {
        throw new Error(
          "Matching event has no transaction hash",
        );
      }

      return transactionHash;
    }

    currentBlock = endBlock + 1n;
  }

  return null;
}