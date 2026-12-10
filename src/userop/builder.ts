import { encodeFunctionData, type Hex } from "viem";

import { addresses } from "../contracts/addresses.js";
import { smartAccountAbi } from "../contracts/abis.js";

import {
  prepareApprovedInvoice,
  validateExecutionGas,
} from "../services/preflight.js";

import type { ValidatedInvoice } from "../account/validation.js";

import { getAccountNonce } from "./state.js";

import { getDefaultGasParameters, calculateMaxGasCost } from "./gas.js";

import type { UnsignedUserOperation } from "./types.js";

export function encodeInvoiceCall(invoice: ValidatedInvoice): Hex {
  return encodeFunctionData({
    abi: smartAccountAbi,

    functionName: "executeSessionInvoice",

    args: [
      invoice.sessionKey,
      invoice.sessionVersion,
      invoice.approvalId,
      invoice.amount,
      invoice.dueDate,
    ],
  });
}

export async function buildInvoiceUserOperation(
  approvalId: Hex,
): Promise<UnsignedUserOperation> {
  const { invoice, blockNumber } = await prepareApprovedInvoice(approvalId);

  const gas = getDefaultGasParameters();

  const maxGasCost = calculateMaxGasCost(gas);

  const [, nonce] = await Promise.all([
    validateExecutionGas(maxGasCost, blockNumber),

    getAccountNonce(blockNumber),
  ]);

  const callData = encodeInvoiceCall(invoice);

  return {
    sender: addresses.smartAccount,

    nonce,

    callData,

    ...gas,
  };
}
