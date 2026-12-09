import {
  isAddressEqual,
  isHex,
  size,
  zeroAddress,
  zeroHash,
  type Address,
  type Hex,
} from "viem";

import type {
  SessionState,
  InvoiceApproval,
} from "./session.js";

import { ValidationError } from "./errors.js";

export interface ValidatedInvoice {
  approvalId: Hex;
  sessionKey: Address;
  sessionVersion: bigint;
  amount: bigint;
  dueDate: bigint;
}

export function validateApprovalId(
  approvalId: Hex,
): void {
  if (
    !isHex(approvalId, { strict: true }) ||
    size(approvalId) !== 32 ||
    approvalId.toLowerCase() === zeroHash
  ) {
    throw new ValidationError(
      "INVALID_APPROVAL_ID",
      "Approval ID must be a non-zero bytes32 value",
    );
  }
}

export function validateSession(
  session: SessionState,
  invoiceContract: Address,
  timestamp: bigint,
): void {
  if (!session.active) {
    throw new ValidationError(
      "SESSION_INACTIVE",
      "Agent session is not active",
    );
  }

  if (timestamp < session.validAfter) {
    throw new ValidationError(
      "SESSION_NOT_YET_VALID",
      "Agent session is not yet valid",
    );
  }

  if (timestamp > session.validUntil) {
    throw new ValidationError(
      "SESSION_EXPIRED",
      "Agent session has expired",
    );
  }

  if (
    !isAddressEqual(
      session.invoiceContract,
      invoiceContract,
    )
  ) {
    throw new ValidationError(
      "INVALID_INVOICE_CONTRACT",
      "Session targets an unexpected invoice contract",
    );
  }
}

export function validateInvoiceApproval(
  session: SessionState,
  approval: InvoiceApproval,
  agent: Address,
  timestamp: bigint,
): ValidatedInvoice {
  validateApprovalId(approval.approvalId);

  if (isAddressEqual(approval.sessionKey, zeroAddress)) {
    throw new ValidationError(
      "APPROVAL_NOT_FOUND",
      "Invoice approval does not exist",
    );
  }

  if (!approval.approved) {
    throw new ValidationError(
      "APPROVAL_NOT_APPROVED",
      "Invoice is not approved",
    );
  }

  if (approval.consumed) {
    throw new ValidationError(
      "APPROVAL_ALREADY_CONSUMED",
      "Invoice approval has already been executed",
    );
  }

  if (!isAddressEqual(approval.sessionKey, agent)) {
    throw new ValidationError(
      "APPROVAL_AGENT_MISMATCH",
      "Approval belongs to another agent",
    );
  }

  if (approval.sessionVersion !== session.version) {
    throw new ValidationError(
      "SESSION_VERSION_MISMATCH",
      "Approval belongs to an outdated session",
    );
  }

  if (approval.amount <= 0n) {
    throw new ValidationError(
      "INVALID_INVOICE_AMOUNT",
      "Invoice amount must be positive",
    );
  }

  if (approval.amount > session.maxInvoiceAmount) {
    throw new ValidationError(
      "INVOICE_AMOUNT_EXCEEDED",
      "Invoice exceeds the maximum authorized amount",
    );
  }

  if (approval.amount > session.remainingInvoiceValue) {
    throw new ValidationError(
      "INVOICE_VALUE_EXCEEDED",
      "Insufficient remaining invoice value allowance",
    );
  }

  if (session.remainingInvoiceCount === 0n) {
    throw new ValidationError(
      "INVOICE_COUNT_EXCEEDED",
      "Session invoice count allowance exhausted",
    );
  }

  if (
    approval.dueDate !== 0n &&
    approval.dueDate <= timestamp
  ) {
    throw new ValidationError(
      "INVALID_DUE_DATE",
      "Invoice due date has expired",
    );
  }

  return {
    approvalId: approval.approvalId,
    sessionKey: approval.sessionKey,
    sessionVersion: approval.sessionVersion,
    amount: approval.amount,
    dueDate: approval.dueDate,
  };
}

export function validateGasBudget(
  session: SessionState,
  maxGasCost: bigint,
  accountBalance: bigint,
  accountDeposit: bigint,
): void {
  if (maxGasCost <= 0n) {
    throw new ValidationError(
      "INVALID_GAS_COST",
      "Maximum gas cost must be positive",
    );
  }

  if (maxGasCost > session.maxGasCostPerOperation) {
    throw new ValidationError(
      "GAS_COST_EXCEEDED",
      "Operation exceeds the authorized gas cost",
    );
  }

  if (maxGasCost > session.remainingGasBudget) {
    throw new ValidationError(
      "GAS_BUDGET_EXCEEDED",
      "Insufficient remaining session gas budget",
    );
  }

  if (maxGasCost > accountBalance + accountDeposit) {
    throw new ValidationError(
      "INSUFFICIENT_ACCOUNT_FUNDS",
      "Smart Account has insufficient gas funds",
    );
  }
}