import { isAddressEqual, zeroAddress } from "viem";

import { Prisma } from "@prisma/client";

import { prisma } from "./client.js";

import { addresses } from "../contracts/addresses.js";

import { publicClient } from "../clients/publicClient.js";

import { invoicePaymentAbi } from "../contracts/abis.js";

import type { ExecutionJob } from "./queue.js";

import type { InvoiceExecutionResult } from "../services/types.js";

type SuccessfulExecution = Extract<
  InvoiceExecutionResult,
  {
    status: "success";
  }
>;

export async function synchronizeCreatedInvoice(
  job: ExecutionJob,

  result: SuccessfulExecution,
): Promise<void> {
  const created = result.invoice;

  const draft = job.draft;

  if (draft.amount === null) {
    throw new Error("Stored invoice amount is missing");
  }

  const expectedAmount = BigInt(draft.amount.toFixed(0));

  const expectedDueDate = draft.dueDate
    ? BigInt(Math.floor(draft.dueDate.getTime() / 1000))
    : BigInt(0);

  if (
    created.approvalId.toLowerCase() !== job.approvalId.toLowerCase() ||
    !isAddressEqual(created.merchant, addresses.smartAccount) ||
    created.amount !== expectedAmount ||
    created.dueDate !== expectedDueDate
  ) {
    throw new Error("Created invoice does not match approved draft");
  }

  const receipt = await publicClient.getTransactionReceipt({
    hash: created.transactionHash,
  });

  if (receipt.status !== "success") {
    throw new Error("Invoice creation transaction was unsuccessful");
  }

  const creationBlock = await publicClient.getBlock({
    blockNumber: receipt.blockNumber,
  });

  // Independently verify actual contract state.

  const onChainInvoice = await publicClient.readContract({
    address: addresses.invoicePayment,

    abi: invoicePaymentAbi,

    functionName: "getInvoice",

    args: [created.invoiceId],

    blockNumber: receipt.blockNumber,
  });

  if (
    onChainInvoice.id !== created.invoiceId ||
    !isAddressEqual(onChainInvoice.merchant, addresses.smartAccount) ||
    onChainInvoice.amount !== expectedAmount ||
    onChainInvoice.dueDate !== expectedDueDate
  ) {
    throw new Error("On-chain invoice state verification failed");
  }

  const invoiceStatus = Number(onChainInvoice.status);

  if (![0, 1, 2].includes(invoiceStatus)) {
    throw new Error("Unknown invoice status");
  }

  const status =
    invoiceStatus === 0
      ? "PENDING"
      : invoiceStatus === 1
        ? "PAID"
        : "CANCELLED";

  const merchantId = draft.batch.merchantId;

  const onChainId = new Prisma.Decimal(created.invoiceId.toString());

  const transactionHash = created.transactionHash.toLowerCase();

  const contractAddress = addresses.invoicePayment.toLowerCase();

  const createdAt = new Date(Number(creationBlock.timestamp) * 1000);

  await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`
        SELECT "id"
        FROM "Merchant"
        WHERE "id" = ${merchantId}
        FOR UPDATE
      `;

      const existing = await tx.invoice.findUnique({
        where: {
          chainId_contractAddress_onChainId: {
            chainId: job.chainId,

            contractAddress,

            onChainId,
          },
        },
      });

      if (
        existing &&
        (existing.merchantId !== merchantId ||
          (existing.draftId !== null && existing.draftId !== draft.id) ||
          existing.creationTxHash.toLowerCase() !== transactionHash ||
          existing.amount.toFixed(0) !== expectedAmount.toString())
      ) {
        throw new Error("Conflicting indexed invoice record");
      }

      if (existing) {
        // The blockchain indexer may have already
        // discovered this invoice.

        await tx.invoice.update({
          where: {
            id: existing.id,
          },

          data: {
            draftId: draft.id,

            customerId: draft.customerId,

            description: draft.description,

            externalReference: draft.externalReference,
          },
        });
      } else {
        await tx.invoice.create({
          data: {
            merchantId,

            customerId: draft.customerId,

            draftId: draft.id,

            chainId: job.chainId,

            contractAddress,

            onChainId,

            amount: new Prisma.Decimal(expectedAmount.toString()),

            tokenAddress: addresses.paymentToken.toLowerCase(),

            tokenDecimals: 6,

            description: draft.description,

            externalReference: draft.externalReference,

            dueDate: draft.dueDate,

            status,

            payerAddress: isAddressEqual(onChainInvoice.payer, zeroAddress)
              ? null
              : onChainInvoice.payer.toLowerCase(),

            creationTxHash: transactionHash,

            creationBlock: receipt.blockNumber,

            onChainCreatedAt: createdAt,
          },
        });
      }

      await tx.execution.update({
        where: {
          id: job.id,
        },

        data: {
          status: "SUCCESS",

          userOpHash: result.userOpHash.toLowerCase(),

          transactionHash,

          nonce: new Prisma.Decimal(result.nonce.toString()),

          fromBlock: result.fromBlock,

          blockNumber: receipt.blockNumber,

          actualGasCost: new Prisma.Decimal(created.actualGasCost.toString()),

          actualGasUsed: new Prisma.Decimal(created.actualGasUsed.toString()),

          errorCode: null,

          errorMessage: null,

          completedAt: new Date(),
        },
      });

      await tx.invoiceDraft.update({
        where: {
          id: draft.id,
        },

        data: {
          status: "EXECUTED",
        },
      });

      const remaining = await tx.invoiceDraft.count({
        where: {
          batchId: draft.batchId,

          status: {
            notIn: ["EXECUTED", "REJECTED"],
          },
        },
      });

      await tx.importBatch.update({
        where: {
          id: draft.batchId,
        },

        data: {
          ...(remaining === 0
            ? {
                status: "COMPLETED" as const,
              }
            : {}),

          updatedAt: new Date(),
        },
      });
    },

    {
      maxWait: 10_000,
      timeout: 60_000,
    },
  );
}
