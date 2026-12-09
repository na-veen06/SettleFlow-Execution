import { describe, expect, it, beforeEach, vi } from "vitest";

import { keccak256, toHex } from "viem";

const mocks = vi.hoisted(() => ({
  getContractEvents: vi.fn(),
  getTransactionReceipt: vi.fn(),
}));

vi.mock("../src/clients/publicClient.js", () => ({
  publicClient: {
    getContractEvents: mocks.getContractEvents,
    getTransactionReceipt: mocks.getTransactionReceipt,
  },
}));

import {
  findOperationTransaction,
  recoverOperationReceipt,
} from "../src/userop/recovery.js";

import { addresses } from "../src/contracts/addresses.js";

const USER_OP_HASH = keccak256(toHex("recovery-test-operation"));

const TX_HASH = keccak256(toHex("recovery-test-transaction"));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("UserOperation transaction discovery", () => {
  it("finds a transaction in the first page", async () => {
    mocks.getContractEvents.mockResolvedValue([
      {
        transactionHash: TX_HASH,
      },
    ]);

    const result = await findOperationTransaction(USER_OP_HASH, 1000n, 5000n);

    expect(result).toBe(TX_HASH);

    expect(mocks.getContractEvents).toHaveBeenCalledTimes(1);
  });

  it("queries at most 1000 blocks per page", async () => {
    mocks.getContractEvents.mockResolvedValue([]);

    await findOperationTransaction(USER_OP_HASH, 1000n, 3500n);

    expect(mocks.getContractEvents).toHaveBeenCalledTimes(3);

    expect(mocks.getContractEvents).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        fromBlock: 1000n,
        toBlock: 1999n,
      }),
    );

    expect(mocks.getContractEvents).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        fromBlock: 2000n,
        toBlock: 2999n,
      }),
    );

    expect(mocks.getContractEvents).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        fromBlock: 3000n,
        toBlock: 3500n,
      }),
    );
  });

  it("finds an operation in a later page", async () => {
    mocks.getContractEvents.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        transactionHash: TX_HASH,
      },
    ]);

    const result = await findOperationTransaction(USER_OP_HASH, 1000n, 5000n);

    expect(result).toBe(TX_HASH);

    expect(mocks.getContractEvents).toHaveBeenCalledTimes(2);
  });

  it("filters by EntryPoint, operation hash and sender", async () => {
    mocks.getContractEvents.mockResolvedValue([]);

    await findOperationTransaction(USER_OP_HASH, 1000n, 1100n);

    expect(mocks.getContractEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        address: addresses.entryPoint,
        eventName: "UserOperationEvent",

        args: {
          userOpHash: USER_OP_HASH,
          sender: addresses.smartAccount,
        },

        strict: true,
      }),
    );
  });

  it("returns null when no event is found", async () => {
    mocks.getContractEvents.mockResolvedValue([]);

    expect(
      await findOperationTransaction(USER_OP_HASH, 1000n, 1100n),
    ).toBeNull();
  });

  it("rejects an invalid block range", async () => {
    await expect(
      findOperationTransaction(USER_OP_HASH, 2000n, 1000n),
    ).rejects.toThrow("Invalid block range");

    expect(mocks.getContractEvents).not.toHaveBeenCalled();
  });

  it("rejects multiple matching events", async () => {
    mocks.getContractEvents.mockResolvedValue([
      { transactionHash: TX_HASH },
      { transactionHash: TX_HASH },
    ]);

    await expect(
      findOperationTransaction(USER_OP_HASH, 1000n, 1100n),
    ).rejects.toThrow("Multiple matching UserOperation events");
  });

  it("rejects an event without a transaction hash", async () => {
    mocks.getContractEvents.mockResolvedValue([
      {
        transactionHash: null,
      },
    ]);

    await expect(
      findOperationTransaction(USER_OP_HASH, 1000n, 1100n),
    ).rejects.toThrow("Matching event has no transaction hash");
  });

  it("propagates RPC errors instead of reporting no event", async () => {
    mocks.getContractEvents.mockRejectedValue(new Error("RPC unavailable"));

    await expect(
      findOperationTransaction(USER_OP_HASH, 1000n, 1100n),
    ).rejects.toThrow("RPC unavailable");
  });
});

describe("Blockchain receipt recovery", () => {
  it("rejects a reverted EntryPoint transaction", async () => {
    mocks.getTransactionReceipt.mockResolvedValue({
      status: "reverted",
      logs: [],
    });

    await expect(
      recoverOperationReceipt(USER_OP_HASH, TX_HASH),
    ).rejects.toThrow("EntryPoint transaction reverted");
  });

  it("rejects a receipt without the expected event", async () => {
    mocks.getTransactionReceipt.mockResolvedValue({
      status: "success",
      logs: [],
    });

    await expect(
      recoverOperationReceipt(USER_OP_HASH, TX_HASH),
    ).rejects.toThrow("Expected UserOperationEvent not found");
  });
});
