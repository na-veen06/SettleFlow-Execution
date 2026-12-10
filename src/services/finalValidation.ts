import { isAddressEqual, type Hex } from "viem";

import { addresses } from "../contracts/addresses.js";

import { ValidationError } from "../account/errors.js";

import { prepareApprovedInvoice, validateExecutionGas } from "./preflight.js";

import { encodeInvoiceCall } from "../userop/builder.js";

import { calculateMaxGasCost } from "../userop/gas.js";

import { getAccountNonce } from "../userop/state.js";

import type { UnsignedUserOperation } from "../userop/types.js";

export async function validateBeforeSigning(
  approvalId: Hex,
  operation: UnsignedUserOperation,
): Promise<void> {
  if (!isAddressEqual(operation.sender, addresses.smartAccount)) {
    throw new ValidationError(
      "OPERATION_SENDER_MISMATCH",
      "UserOperation sender does not match the Smart Account",
    );
  }

  const { invoice, blockNumber } = await prepareApprovedInvoice(approvalId);

  const expectedCallData = encodeInvoiceCall(invoice);

  if (operation.callData.toLowerCase() !== expectedCallData.toLowerCase()) {
    throw new ValidationError(
      "OPERATION_CALLDATA_MISMATCH",
      "UserOperation calldata does not match the approved invoice",
    );
  }

  const maxGasCost = calculateMaxGasCost(operation);

  const [, currentNonce] = await Promise.all([
    validateExecutionGas(maxGasCost, blockNumber),

    getAccountNonce(blockNumber),
  ]);

  if (operation.nonce !== currentNonce) {
    throw new ValidationError(
      "OPERATION_NONCE_CHANGED",
      "Smart Account nonce changed before signing",
    );
  }
}
