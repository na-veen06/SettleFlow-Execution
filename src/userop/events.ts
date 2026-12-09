import {
  isAddressEqual,
  parseEventLogs,
  type Hex,
} from "viem";

import { addresses } from "../contracts/addresses.js";

import {
  smartAccountAbi,
  invoicePaymentAbi,
} from "../contracts/abis.js";

import type {
  OperationReceipt,
} from "./receipt.js";

export function extractCreatedInvoice(
  receipt: OperationReceipt,
  expectedApprovalId: Hex,
) {
  if (
    !receipt.success ||
    receipt.receipt.status !== "success"
  ) {
    throw new Error(
      "Cannot reconcile unsuccessful UserOperation",
    );
  }

  const accountLogs = receipt.logs.filter(
    (log) =>
      isAddressEqual(
        log.address,
        addresses.smartAccount,
      ),
  );

  const executions = parseEventLogs({
    abi: smartAccountAbi,
    eventName: "ApprovedInvoiceExecuted",
    logs: accountLogs,
    strict: true,
  });

  const execution = executions.find(
    (event) =>
      event.args.approvalId.toLowerCase() ===
      expectedApprovalId.toLowerCase(),
  );

  if (!execution) {
    throw new Error(
      "Expected invoice execution event not found",
    );
  }

  const {
    approvalId,
    sessionKey,
    invoiceId,
    amount,
  } = execution.args;

  if (!isAddressEqual(sessionKey, addresses.agent)) {
    throw new Error("Unexpected executing session key");
  }

  const invoiceLogs = receipt.logs.filter(
    (log) =>
      isAddressEqual(
        log.address,
        addresses.invoicePayment,
      ),
  );

  const createdInvoices = parseEventLogs({
    abi: invoicePaymentAbi,
    eventName: "InvoiceCreated",
    logs: invoiceLogs,
    strict: true,
  });

  const created = createdInvoices.find(
    (event) =>
      event.args.invoiceId === invoiceId &&
      event.args.amount === amount &&
      isAddressEqual(
        event.args.merchant,
        addresses.smartAccount,
      ),
  );

  if (!created) {
    throw new Error(
      "Matching InvoiceCreated event not found",
    );
  }

  return {
    approvalId,
    sessionKey,
    invoiceId,
    amount,
    merchant: created.args.merchant,
    dueDate: created.args.dueDate,
    userOpHash: receipt.userOpHash,
    transactionHash: receipt.receipt.transactionHash,
    actualGasCost: receipt.actualGasCost,
    actualGasUsed: receipt.actualGasUsed,
  };
}