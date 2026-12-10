import { isAddressEqual, type Hex } from "viem";

import { Prisma } from "@prisma/client";

import { prisma } from "../database/client.js";

import {
  persistPreparedExecution,
  persistSubmittedExecution,
} from "../database/executionTracking.js";

import { addresses } from "../contracts/addresses.js";

import { qdayAevum } from "../config/chain.js";

import { ValidationError } from "../account/errors.js";

import { hasUnlockedSigner } from "../account/memorySigner.js";

import { prepareApprovedInvoice } from "../services/preflight.js";

import { executeApprovedInvoice } from "../services/invoiceExecution.js";

import {
  getExecutionRecord,
  getUnresolvedExecutionRecords,
} from "../services/journal.js";

import { synchronizeCreatedInvoice } from "../database/synchronize.js";

import type { ExecutionJob } from "../database/queue.js";

export async function processExecutionJob(job: ExecutionJob): Promise<void> {
  if (!hasUnlockedSigner()) {
    throw new Error("Worker cannot execute with a locked signer");
  }

  const draft = job.draft;

  const merchant = draft.batch.merchant;

  if (
    job.chainId !== qdayAevum.id ||
    merchant.chainId !== qdayAevum.id ||
    !isAddressEqual(job.smartAccount as Hex, addresses.smartAccount) ||
    !isAddressEqual(
      merchant.smartAccountAddress as Hex,
      addresses.smartAccount,
    ) ||
    !isAddressEqual(merchant.ownerAddress as Hex, addresses.owner) ||
    !isAddressEqual(job.agentAddress as Hex, addresses.agent)
  ) {
    throw new Error("Execution configuration mismatch");
  }

  if (
    draft.status !== "EXECUTING" ||
    draft.approvalId?.toLowerCase() !== job.approvalId.toLowerCase() ||
    draft.sessionVersion !== job.sessionVersion ||
    draft.amount === null
  ) {
    throw new Error("Execution job does not match draft");
  }

  const approvalId = job.approvalId as Hex;

  console.log("\nProcessing:", draft.externalReference ?? draft.id);

  console.log("Execution ID:", job.id);
  console.log("Approval ID:", approvalId);

  try {
    const existing = await getExecutionRecord(approvalId);

    if (existing) {
      if (existing.approvalId.toLowerCase() !== approvalId.toLowerCase()) {
        throw new Error("Journal approval ID does not match execution job");
      }

      if (
        job.userOpHash &&
        job.userOpHash.toLowerCase() !== existing.userOpHash.toLowerCase()
      ) {
        throw new Error("Journal UserOperation hash does not match database");
      }

      if (
        job.nonce !== null &&
        BigInt(job.nonce.toFixed(0)) !== existing.nonce
      ) {
        throw new Error("Journal nonce does not match database");
      }

      if (job.fromBlock !== null && job.fromBlock !== existing.fromBlock) {
        throw new Error("Journal starting block does not match database");
      }
    }

    if (!existing) {
      // A missing journal must not cause a known
      // submitted operation to be broadcast again.

      if (
        job.userOpHash ||
        job.status === "SUBMITTED" ||
        job.status === "PENDING"
      ) {
        throw new Error(
          "Execution journal is missing for an unresolved operation",
        );
      }

      const unresolved = await getUnresolvedExecutionRecords();

      if (unresolved.length > 0) {
        throw new Error(
          "Another unresolved UserOperation must be reconciled first",
        );
      }

      const prepared = await prepareApprovedInvoice(approvalId);

      const expectedDueDate = draft.dueDate
        ? BigInt(Math.floor(draft.dueDate.getTime() / 1000))
        : BigInt(0);

      if (
        prepared.invoice.amount !== BigInt(draft.amount.toFixed(0)) ||
        prepared.invoice.dueDate !== expectedDueDate ||
        prepared.invoice.sessionVersion !== job.sessionVersion
      ) {
        throw new Error("Current authorization differs from queued invoice");
      }
    }

    // Reuse our existing tested execution engine.

    const result = await executeApprovedInvoice(approvalId, {
      onPrepared: async (reference) => {
        await persistPreparedExecution(job, reference);

        console.log("UserOperation prepared:", reference.userOpHash);
      },

      onSubmitted: async (reference) => {
        await persistSubmittedExecution(job, reference);

        console.log("UserOperation submitted:", reference.userOpHash);
      },
    });

    const reference = {
      userOpHash: result.userOpHash.toLowerCase(),

      nonce: new Prisma.Decimal(result.nonce.toString()),

      fromBlock: result.fromBlock,
    };

    if (result.status === "success") {
      await synchronizeCreatedInvoice(job, result);

      console.log("Status: SUCCESS");

      console.log("Invoice ID:", result.invoice.invoiceId.toString());

      console.log("Transaction:", result.invoice.transactionHash);

      return;
    }

    if (result.status === "reverted") {
      await prisma.$transaction([
        prisma.execution.update({
          where: {
            id: job.id,
          },

          data: {
            ...reference,

            status: "REVERTED",

            transactionHash: result.transactionHash.toLowerCase(),

            actualGasCost: new Prisma.Decimal(result.actualGasCost.toString()),

            errorCode: "USER_OPERATION_REVERTED",

            errorMessage: "UserOperation reverted on-chain",

            completedAt: new Date(),
          },
        }),

        prisma.invoiceDraft.update({
          where: {
            id: draft.id,
          },

          data: {
            status: "FAILED",
          },
        }),
      ]);

      console.log("Status: REVERTED");

      return;
    }

    await prisma.execution.update({
      where: {
        id: job.id,
      },

      data: {
        ...reference,

        status: "PENDING",

        errorCode: "RECEIPT_PENDING",

        errorMessage: result.reason.slice(0, 500),
      },
    });

    console.log("Status: PENDING");
  } catch (error) {
    const record = await getExecutionRecord(approvalId);

    const current = await prisma.execution.findUniqueOrThrow({
      where: {
        id: job.id,
      },
    });

    // Never overwrite a completed execution.

    if (
      current.status === "SUCCESS" ||
      current.status === "REVERTED" ||
      current.status === "FAILED"
    ) {
      throw error;
    }

    // Check recovery references before updating the database.

    if (record) {
      const inconsistent =
        record.approvalId.toLowerCase() !== approvalId.toLowerCase() ||
        (current.userOpHash !== null &&
          current.userOpHash.toLowerCase() !==
            record.userOpHash.toLowerCase()) ||
        (current.nonce !== null &&
          BigInt(current.nonce.toFixed(0)) !== record.nonce) ||
        (current.fromBlock !== null && current.fromBlock !== record.fromBlock);

      if (inconsistent) {
        await prisma.execution.update({
          where: {
            id: job.id,
          },

          data: {
            errorCode: "RECONCILIATION_REQUIRED",

            errorMessage: "Journal and database references differ",
          },
        });

        throw error;
      }

      // An operation may already have been broadcast.
      // Preserve its reference and reconcile later.

      await prisma.execution.update({
        where: {
          id: job.id,
        },

        data: {
          status: "PENDING",

          userOpHash: record.userOpHash.toLowerCase(),

          nonce: new Prisma.Decimal(record.nonce.toString()),

          fromBlock: record.fromBlock,

          errorCode: "RECONCILIATION_REQUIRED",

          errorMessage: "Execution requires further reconciliation",
        },
      });

      throw error;
    }

    // A database reference without a journal is unsafe
    // to retry or declare definitively failed.

    if (
      current.userOpHash ||
      current.status === "SUBMITTED" ||
      current.status === "PENDING"
    ) {
      await prisma.execution.update({
        where: {
          id: job.id,
        },

        data: {
          errorCode: "RECONCILIATION_REQUIRED",

          errorMessage: "Execution reference exists but journal is missing",
        },
      });

      throw error;
    }

    // A consumed approval may indicate execution outside
    // this worker. Do not classify it as a normal failure.

    if (
      error instanceof ValidationError &&
      error.code !== "APPROVAL_ALREADY_CONSUMED" &&
      current.status === "PREPARING"
    ) {
      await prisma.$transaction(async (tx) => {
        const execution = await tx.execution.updateMany({
          where: {
            id: job.id,

            status: "PREPARING",

            userOpHash: null,
          },

          data: {
            status: "FAILED",

            errorCode: error.code,

            errorMessage: error.message.slice(0, 500),

            completedAt: new Date(),
          },
        });

        if (execution.count !== 1) {
          throw new Error("Execution state changed during failure handling");
        }

        const updatedDraft = await tx.invoiceDraft.updateMany({
          where: {
            id: draft.id,

            status: "EXECUTING",

            approvalId: job.approvalId,
          },

          data: {
            status: "FAILED",
          },
        });

        if (updatedDraft.count !== 1) {
          throw new Error("Draft state changed during failure handling");
        }

        await tx.importBatch.update({
          where: {
            id: draft.batchId,
          },

          data: {
            updatedAt: new Date(),
          },
        });
      });

      console.log("Status: FAILED");

      console.log("Validation error:", error.code);

      console.log("Reason:", error.message);

      // Continue processing subsequent queued invoices.

      return;
    }

    // Unknown failures remain recoverable.
    // Stop the worker instead of risking duplicate execution.

    await prisma.execution.update({
      where: {
        id: job.id,
      },

      data: {
        errorCode: "PREPARATION_BLOCKED",

        errorMessage: "Execution preparation requires attention",
      },
    });

    throw error;
  }
}
