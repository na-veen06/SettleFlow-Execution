import { describe, expect, it, beforeEach, vi } from "vitest";

import { keccak256, toHex } from "viem";

const mocks = vi.hoisted(() => ({
  build: vi.fn(),
  sign: vi.fn(),
  submit: vi.fn(),
  wait: vi.fn(),
  extract: vi.fn(),
  save: vi.fn(),
  getRecord: vi.fn(),
  getUnresolved: vi.fn(),
  getBlockNumber: vi.fn(),
  finalValidation: vi.fn(),
}));

vi.mock("../src/clients/publicClient.js", () => ({
  publicClient: {
    getBlockNumber: mocks.getBlockNumber,
  },
}));

vi.mock("../src/userop/builder.js", () => ({
  buildInvoiceUserOperation: mocks.build,
}));

vi.mock("../src/account/signer.js", () => ({
  signUserOperation: mocks.sign,
}));

vi.mock("../src/userop/submit.js", () => ({
  submitUserOperation: mocks.submit,

  SubmissionUncertainError: class extends Error {},
}));

vi.mock("../src/userop/receipt.js", () => ({
  waitForOperationReceipt: mocks.wait,
}));

vi.mock("../src/userop/events.js", () => ({
  extractCreatedInvoice: mocks.extract,
}));

vi.mock("../src/services/journal.js", () => ({
  saveExecutionRecord: mocks.save,
  getExecutionRecord: mocks.getRecord,
  getUnresolvedExecutionRecords: mocks.getUnresolved,
}));

vi.mock("../src/services/finalValidation.js", () => ({
  validateBeforeSigning: mocks.finalValidation,
}));

import { executeApprovedInvoice } from "../src/services/invoiceExecution.js";

import { SubmissionUncertainError } from "../src/userop/submit.js";

const APPROVAL_ID = keccak256(toHex("execution-test-001"));

const USER_OP_HASH = keccak256(toHex("user-operation-001"));

const TX_HASH = keccak256(toHex("transaction-001"));

const REFERENCE = {
  approvalId: APPROVAL_ID,
  userOpHash: USER_OP_HASH,
  fromBlock: 5274000n,
  nonce: 1n,
};

const OPERATION = {
  nonce: 1n,
};

const SIGNED = {
  userOpHash: USER_OP_HASH,
  userOperation: OPERATION,
};

const RECEIPT = {
  nonce: 1n,
  actualGasCost: 900000000000000n,

  receipt: {
    transactionHash: TX_HASH,
    status: "success",
  },
};

const INVOICE = {
  approvalId: APPROVAL_ID,
  invoiceId: 2n,
  amount: 200000000n,
  userOpHash: USER_OP_HASH,
  transactionHash: TX_HASH,
};

mocks.finalValidation.mockResolvedValue(undefined);

beforeEach(() => {
  vi.resetAllMocks();

  mocks.getRecord.mockResolvedValue(null);
  mocks.getUnresolved.mockResolvedValue([]);

  mocks.build.mockResolvedValue(OPERATION);
  mocks.sign.mockResolvedValue(SIGNED);
  mocks.submit.mockResolvedValue(USER_OP_HASH);

  mocks.getBlockNumber.mockResolvedValue(5274000n);

  mocks.save.mockResolvedValue(undefined);

  mocks.wait.mockResolvedValue({
    status: "success",
    userOpHash: USER_OP_HASH,
    receipt: RECEIPT,
  });

  mocks.extract.mockReturnValue(INVOICE);
});

describe("Unified invoice execution", () => {
  it("successfully executes an approved invoice", async () => {
    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("success");

    expect(mocks.build).toHaveBeenCalledWith(APPROVAL_ID);

    expect(mocks.sign).toHaveBeenCalledWith(OPERATION);

    expect(mocks.submit).toHaveBeenCalledWith(SIGNED);

    expect(mocks.extract).toHaveBeenCalledWith(RECEIPT, APPROVAL_ID);
  });

  it("persists the operation before submission", async () => {
    await executeApprovedInvoice(APPROVAL_ID);

    expect(mocks.save).toHaveBeenNthCalledWith(1, REFERENCE, "prepared");

    expect(mocks.save.mock.invocationCallOrder[0]!).toBeLessThan(
      mocks.submit.mock.invocationCallOrder[0]!,
    );
  });

  it("records successful execution", async () => {
    await executeApprovedInvoice(APPROVAL_ID);

    expect(mocks.save).toHaveBeenLastCalledWith(REFERENCE, "success");
  });

  it("does not resubmit an existing operation", async () => {
    mocks.getRecord.mockResolvedValue({
      ...REFERENCE,
      status: "submitted",
      updatedAt: new Date().toISOString(),
    });

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("success");

    expect(mocks.build).not.toHaveBeenCalled();
    expect(mocks.sign).not.toHaveBeenCalled();
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("blocks new operations when another is unresolved", async () => {
    mocks.getUnresolved.mockResolvedValue([
      {
        ...REFERENCE,
        status: "pending",
      },
    ]);

    await expect(executeApprovedInvoice(APPROVAL_ID)).rejects.toThrow(
      "Resolve the previous UserOperation",
    );

    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("returns pending when no receipt is available", async () => {
    mocks.wait.mockResolvedValue({
      status: "pending",
      userOpHash: USER_OP_HASH,
    });

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("pending");

    expect(mocks.save).toHaveBeenLastCalledWith(REFERENCE, "pending");
  });

  it("handles a reverted UserOperation", async () => {
    mocks.wait.mockResolvedValue({
      status: "reverted",
      userOpHash: USER_OP_HASH,
      receipt: RECEIPT,
    });

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("reverted");

    expect(mocks.extract).not.toHaveBeenCalled();

    expect(mocks.save).toHaveBeenLastCalledWith(REFERENCE, "reverted");
  });

  it("reconciles an uncertain submission without retrying", async () => {
    const error = Object.assign(
      Object.create(SubmissionUncertainError.prototype),
      {
        message: "Submission uncertain",
      },
    );

    mocks.submit.mockRejectedValue(error);

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("success");

    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.wait).toHaveBeenCalledTimes(1);
  });

  it("preserves the operation when receipt retrieval fails", async () => {
    mocks.wait.mockRejectedValue(new Error("RPC unavailable"));

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("pending");

    expect(mocks.submit).toHaveBeenCalledTimes(1);

    expect(mocks.save).toHaveBeenLastCalledWith(REFERENCE, "pending");
  });

  it("rejects a receipt with an unexpected nonce", async () => {
    mocks.wait.mockResolvedValue({
      status: "success",
      userOpHash: USER_OP_HASH,

      receipt: {
        ...RECEIPT,
        nonce: 99n,
      },
    });

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("pending");
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it("does not submit when validation fails", async () => {
    mocks.build.mockRejectedValue(new Error("Approval already consumed"));

    await expect(executeApprovedInvoice(APPROVAL_ID)).rejects.toThrow(
      "Approval already consumed",
    );

    expect(mocks.sign).not.toHaveBeenCalled();
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("does not submit when journal persistence fails", async () => {
    mocks.save.mockRejectedValue(new Error("Disk unavailable"));

    await expect(executeApprovedInvoice(APPROVAL_ID)).rejects.toThrow(
      "Disk unavailable",
    );

    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("prevents concurrent executions", async () => {
    const first = executeApprovedInvoice(APPROVAL_ID);

    await expect(executeApprovedInvoice(APPROVAL_ID)).rejects.toThrow(
      "Another invoice execution is in progress",
    );

    await first;

    expect(mocks.submit).toHaveBeenCalledTimes(1);
  });

  it("does not resubmit after invoice extraction fails", async () => {
    mocks.extract.mockImplementation(() => {
      throw new Error("Invoice event not found");
    });

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("pending");
    expect(mocks.submit).toHaveBeenCalledTimes(1);
  });

  it("performs final validation before signing", async () => {
    await executeApprovedInvoice(APPROVAL_ID);

    expect(mocks.finalValidation).toHaveBeenCalledWith(APPROVAL_ID, OPERATION);

    expect(mocks.finalValidation.mock.invocationCallOrder[0]!).toBeLessThan(
      mocks.sign.mock.invocationCallOrder[0]!,
    );
  });

  it("blocks signing when final validation fails", async () => {
    mocks.finalValidation.mockRejectedValue(
      new Error("Merchant daily limit exceeded"),
    );

    await expect(executeApprovedInvoice(APPROVAL_ID)).rejects.toThrow(
      "Merchant daily limit exceeded",
    );

    expect(mocks.sign).not.toHaveBeenCalled();

    expect(mocks.submit).not.toHaveBeenCalled();

    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("does not revalidate an existing submitted operation", async () => {
    mocks.getRecord.mockResolvedValue({
      ...REFERENCE,

      status: "submitted",

      updatedAt: new Date().toISOString(),
    });

    const result = await executeApprovedInvoice(APPROVAL_ID);

    expect(result.status).toBe("success");

    expect(mocks.finalValidation).not.toHaveBeenCalled();

    expect(mocks.sign).not.toHaveBeenCalled();

    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("does not submit when final validation detects a changed nonce", async () => {
    mocks.finalValidation.mockRejectedValue(
      new Error("Smart Account nonce changed before signing"),
    );

    await expect(executeApprovedInvoice(APPROVAL_ID)).rejects.toThrow(
      "Smart Account nonce changed before signing",
    );

    expect(mocks.sign).not.toHaveBeenCalled();

    expect(mocks.submit).not.toHaveBeenCalled();
  });
});
