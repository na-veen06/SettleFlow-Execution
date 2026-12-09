import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

import { mkdtemp, rm } from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import { keccak256, toHex } from "viem";

import type { ExecutionReference } from "../src/services/types.js";

let temporaryDirectory: string;

let journal: typeof import("../src/services/journal.js");

function createReference(label = "invoice-001"): ExecutionReference {
  return {
    approvalId: keccak256(toHex(label)),
    userOpHash: keccak256(toHex(`${label}-operation`)),
    fromBlock: 5274000n,
    nonce: 1n,
  };
}

beforeEach(async () => {
  temporaryDirectory = await mkdtemp(join(tmpdir(), "settleflow-journal-"));

  vi.spyOn(process, "cwd").mockReturnValue(temporaryDirectory);

  vi.resetModules();

  journal = await import("../src/services/journal.js");

  vi.restoreAllMocks();
});

afterEach(async () => {
  await rm(temporaryDirectory, {
    recursive: true,
    force: true,
  });
});

describe("Execution journal", () => {
  it("returns null for a nonexistent record", async () => {
    const reference = createReference();

    expect(await journal.getExecutionRecord(reference.approvalId)).toBeNull();
  });

  it("persists an execution record", async () => {
    const reference = createReference();

    await journal.saveExecutionRecord(reference, "prepared");

    const record = await journal.getExecutionRecord(reference.approvalId);

    expect(record).toMatchObject({
      ...reference,
      status: "prepared",
    });
  });

  it("restores bigint fields correctly", async () => {
    const reference = createReference();

    await journal.saveExecutionRecord(reference, "submitted");

    const record = await journal.getExecutionRecord(reference.approvalId);

    expect(typeof record?.nonce).toBe("bigint");
    expect(typeof record?.fromBlock).toBe("bigint");
  });

  it("updates an existing execution record", async () => {
    const reference = createReference();

    await journal.saveExecutionRecord(reference, "prepared");

    await journal.saveExecutionRecord(reference, "success");

    const record = await journal.getExecutionRecord(reference.approvalId);

    expect(record?.status).toBe("success");
  });

  it("returns an empty unresolved list initially", async () => {
    expect(await journal.getUnresolvedExecutionRecords()).toEqual([]);
  });

  it("identifies unresolved operations", async () => {
    await journal.saveExecutionRecord(createReference("prepared"), "prepared");

    await journal.saveExecutionRecord(
      createReference("submitted"),
      "submitted",
    );

    await journal.saveExecutionRecord(createReference("pending"), "pending");

    const records = await journal.getUnresolvedExecutionRecords();

    expect(records).toHaveLength(3);
  });

  it("excludes completed and reverted operations", async () => {
    await journal.saveExecutionRecord(createReference("success"), "success");

    await journal.saveExecutionRecord(createReference("reverted"), "reverted");

    expect(await journal.getUnresolvedExecutionRecords()).toEqual([]);
  });

  it("rejects an invalid approval ID", async () => {
    await expect(journal.getExecutionRecord("0x1234")).rejects.toThrow(
      "Invalid approval ID",
    );
  });
});
