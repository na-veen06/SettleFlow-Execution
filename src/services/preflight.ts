import type { Hex } from "viem";

import { publicClient } from "../clients/publicClient.js";
import { addresses } from "../contracts/addresses.js";

import {
  getSessionState,
  getInvoiceApproval,
} from "../account/session.js";

import {
  validateApprovalId,
  validateSession,
  validateInvoiceApproval,
  validateGasBudget,
} from "../account/validation.js";

import {
  getAccountBalance,
  getAccountDeposit,
} from "../userop/state.js";

export async function prepareApprovedInvoice(
  approvalId: Hex,
) {
  validateApprovalId(approvalId);

  const [session, approval, block] = await Promise.all([
    getSessionState(),
    getInvoiceApproval(approvalId),
    publicClient.getBlock(),
  ]);

  validateSession(
    session,
    addresses.invoicePayment,
    block.timestamp,
  );

  const invoice = validateInvoiceApproval(
    session,
    approval,
    addresses.agent,
    block.timestamp,
  );

  return {
    invoice,
    session,
    timestamp: block.timestamp,
  };
}

export async function validateExecutionGas(
  maxGasCost: bigint,
): Promise<void> {
  const [session, balance, deposit] = await Promise.all([
    getSessionState(),
    getAccountBalance(),
    getAccountDeposit(),
  ]);

  validateGasBudget(
    session,
    maxGasCost,
    balance,
    deposit,
  );
}