import {
  mkdir,
  writeFile,
  readFile,
  rename,
  readdir,
} from "node:fs/promises";

import { resolve } from "node:path";

import {
  isHex,
  size,
  type Hex,
} from "viem";

import type {
  ExecutionReference,
} from "./types.js";

const JOURNAL_DIRECTORY = resolve(
  process.cwd(),
  ".execution-journal",
);

export type JournalStatus =
  | "prepared"
  | "submitted"
  | "pending"
  | "success"
  | "reverted";

export interface JournalRecord
  extends ExecutionReference {
  status: JournalStatus;
  updatedAt: string;
}

function getRecordPath(approvalId: Hex): string {
  if (
    !isHex(approvalId, { strict: true }) ||
    size(approvalId) !== 32
  ) {
    throw new Error("Invalid approval ID");
  }

  return resolve(
    JOURNAL_DIRECTORY,
    `${approvalId.toLowerCase()}.json`,
  );
}

export async function saveExecutionRecord(
  reference: ExecutionReference,
  status: JournalStatus,
): Promise<void> {
  await mkdir(JOURNAL_DIRECTORY, {
    recursive: true,
    mode: 0o700,
  });

  const record: JournalRecord = {
    ...reference,
    status,
    updatedAt: new Date().toISOString(),
  };

  const path = getRecordPath(reference.approvalId);
  const temporaryPath = `${path}.tmp`;

  const content = JSON.stringify(
    record,
    (_, value) =>
      typeof value === "bigint"
        ? value.toString()
        : value,
    2,
  );

  await writeFile(temporaryPath, content, {
    mode: 0o600,
  });

  await rename(temporaryPath, path);
}

export async function getExecutionRecord(
  approvalId: Hex,
): Promise<JournalRecord | null> {
  try {
    const content = await readFile(
      getRecordPath(approvalId),
      "utf8",
    );

    const record = JSON.parse(content);

    return {
      ...record,
      fromBlock: BigInt(record.fromBlock),
      nonce: BigInt(record.nonce),
    };
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return null;
    }

    throw error;
  }
}

export async function getUnresolvedExecutionRecords():
  Promise<JournalRecord[]> {
  let files: string[];

  try {
    files = await readdir(JOURNAL_DIRECTORY);
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return [];
    }

    throw error;
  }

  const records: JournalRecord[] = [];

  for (const file of files) {
    if (!/^0x[0-9a-f]{64}\.json$/.test(file)) {
      continue;
    }

    const approvalId = file.slice(0, -5) as Hex;

    const record =
      await getExecutionRecord(approvalId);

    if (
      record &&
      record.status !== "success" &&
      record.status !== "reverted"
    ) {
      records.push(record);
    }
  }

  return records;
}