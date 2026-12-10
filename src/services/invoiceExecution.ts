import type { Hex } from "viem";

import { publicClient } from "../clients/publicClient.js";

import { validateApprovalId } from "../account/validation.js";

import { buildInvoiceUserOperation } from "../userop/builder.js";

import { signUserOperation } from "../account/signer.js";

import {
  submitUserOperation,
  SubmissionUncertainError,
} from "../userop/submit.js";

import { waitForOperationReceipt } from "../userop/receipt.js";

import { extractCreatedInvoice } from "../userop/events.js";

import {
  saveExecutionRecord,
  getExecutionRecord,
  getUnresolvedExecutionRecords,
} from "./journal.js";

import type { ExecutionReference, InvoiceExecutionResult } from "./types.js";

import { validateBeforeSigning } from "./finalValidation.js";

let executionInProgress = false;

async function reconcileExecution(
  reference: ExecutionReference,
): Promise<InvoiceExecutionResult> {
  try {
    const result = await waitForOperationReceipt(
      reference.userOpHash,
      120_000,
      5_000,
      reference.fromBlock,
    );

    if (result.status === "pending") {
      await saveExecutionRecord(reference, "pending");

      return {
        ...reference,
        status: "pending",
        reason: "Execution receipt not yet available",
      };
    }

    if (result.receipt.nonce !== reference.nonce) {
      throw new Error("Unexpected operation nonce");
    }

    if (result.status === "reverted") {
      await saveExecutionRecord(reference, "reverted");

      return {
        ...reference,
        status: "reverted",
        transactionHash: result.receipt.receipt.transactionHash,
        actualGasCost: result.receipt.actualGasCost,
      };
    }

    const invoice = extractCreatedInvoice(result.receipt, reference.approvalId);

    await saveExecutionRecord(reference, "success");

    return {
      ...reference,
      status: "success",
      invoice,
    };
  } catch (error) {
    await saveExecutionRecord(reference, "pending");

    return {
      ...reference,
      status: "pending",
      reason:
        error instanceof Error
          ? error.message
          : "Unable to reconcile operation",
    };
  }
}

export interface ExecutionLifecycle {
  onPrepared?: (reference: ExecutionReference) => Promise<void>;

  onSubmitted?: (reference: ExecutionReference) => Promise<void>;
}

export async function executeApprovedInvoice(
  approvalId: Hex,
  lifecycle: ExecutionLifecycle = {},
): Promise<InvoiceExecutionResult> {
  validateApprovalId(approvalId);

  if (executionInProgress) {
    throw new Error("Another invoice execution is in progress");
  }

  executionInProgress = true;

  try {
    // 1. Check whether this approval has an existing
    // execution record.

    const existing = await getExecutionRecord(approvalId);

    if (existing) {
      // Reconcile the existing operation.
      // Never automatically submit it again.

      return await reconcileExecution(existing);
    }

    // 2. Prevent another operation from using
    // an unresolved account nonce.

    const unresolved = await getUnresolvedExecutionRecords();

    if (unresolved.length > 0) {
      throw new Error(
        "Resolve the previous UserOperation before submitting another",
      );
    }

    // 3. Build and validate the UserOperation.

    const userOperation = await buildInvoiceUserOperation(approvalId);

    await validateBeforeSigning(approvalId, userOperation);
    // 4. Sign with the restricted agent key.

    const signed = await signUserOperation(userOperation);

    // 5. Record the starting block and operation hash.

    const fromBlock = await publicClient.getBlockNumber();

    const reference: ExecutionReference = {
      approvalId,
      userOpHash: signed.userOpHash,
      fromBlock,
      nonce: userOperation.nonce,
    };

    // Persist BEFORE broadcasting.

    await saveExecutionRecord(reference, "prepared");

    // Persist the database reference before broadcasting.

    await lifecycle.onPrepared?.(reference);

    // 6. Submit to QDay bundler.

    try {
      await submitUserOperation(signed);

      await saveExecutionRecord(reference, "submitted");

      await lifecycle.onSubmitted?.(reference);
    } catch (error) {
      if (!(error instanceof SubmissionUncertainError)) {
        throw error;
      }

      // The bundler may have accepted the operation.
      // Continue reconciliation without resubmitting.

      await saveExecutionRecord(reference, "pending");
    }

    // 7. Monitor and reconcile execution.

    return await reconcileExecution(reference);
  } finally {
    executionInProgress = false;
  }
}
