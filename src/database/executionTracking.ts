import { Prisma } from "@prisma/client";

import { prisma } from "./client.js";

import type { ExecutionJob } from "./queue.js";

import type { ExecutionReference } from "../services/types.js";

export async function persistPreparedExecution(
  job: ExecutionJob,
  reference: ExecutionReference,
): Promise<void> {
  if (reference.approvalId.toLowerCase() !== job.approvalId.toLowerCase()) {
    throw new Error("Execution approval mismatch");
  }

  const updated = await prisma.execution.updateMany({
    where: {
      id: job.id,

      approvalId: job.approvalId,

      sessionVersion: job.sessionVersion,

      status: "PREPARING",

      userOpHash: null,

      draft: {
        status: "EXECUTING",
      },
    },

    data: {
      userOpHash: reference.userOpHash.toLowerCase(),

      nonce: new Prisma.Decimal(reference.nonce.toString()),

      fromBlock: reference.fromBlock,

      errorCode: null,

      errorMessage: null,
    },
  });

  if (updated.count !== 1) {
    throw new Error("Unable to persist prepared execution");
  }
}

export async function persistSubmittedExecution(
  job: ExecutionJob,
  reference: ExecutionReference,
): Promise<void> {
  const updated = await prisma.execution.updateMany({
    where: {
      id: job.id,

      approvalId: job.approvalId,

      status: "PREPARING",

      userOpHash: reference.userOpHash.toLowerCase(),
    },

    data: {
      status: "SUBMITTED",

      submittedAt: new Date(),

      errorCode: null,

      errorMessage: null,
    },
  });

  if (updated.count !== 1) {
    throw new Error("Unable to persist submitted execution");
  }
}
