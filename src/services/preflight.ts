import type { Hex } from "viem";

import { publicClient } from "../clients/publicClient.js";

import { addresses } from "../contracts/addresses.js";

import { getSessionState, getInvoiceApproval } from "../account/session.js";

import {
  validateApprovalId,
  validateSession,
  validateInvoiceApproval,
  validateGasBudget,
} from "../account/validation.js";

import {
  getMerchantPolicy,
  validateMerchantPolicy,
} from "../account/merchantPolicy.js";

import { getAccountBalance, getAccountDeposit } from "../userop/state.js";

export async function prepareApprovedInvoice(
  approvalId: Hex,
  atBlock?: bigint,
) {
  validateApprovalId(approvalId);

  const block =
    atBlock === undefined
      ? await publicClient.getBlock({
          blockTag: "latest",
        })
      : await publicClient.getBlock({
          blockNumber: atBlock,
        });

  const blockNumber = block.number;

  if (blockNumber === null) {
    throw new Error("Unable to identify validation block");
  }

  const [session, approval, merchantPolicy] = await Promise.all([
    getSessionState(addresses.agent, blockNumber),

    getInvoiceApproval(approvalId, blockNumber),

    getMerchantPolicy(blockNumber),
  ]);

  validateSession(session, addresses.invoicePayment, block.timestamp);

  const invoice = validateInvoiceApproval(
    session,
    approval,
    addresses.agent,
    block.timestamp,
  );

  validateMerchantPolicy(merchantPolicy, invoice.amount);

  return {
    invoice,
    session,
    merchantPolicy,

    timestamp: block.timestamp,

    blockNumber,
  };
}

export async function validateExecutionGas(
  maxGasCost: bigint,
  atBlock?: bigint,
): Promise<void> {
  const blockNumber = atBlock ?? (await publicClient.getBlockNumber());

  const [session, balance, deposit] = await Promise.all([
    getSessionState(addresses.agent, blockNumber),

    getAccountBalance(blockNumber),

    getAccountDeposit(blockNumber),
  ]);

  validateGasBudget(session, maxGasCost, balance, deposit);
}
