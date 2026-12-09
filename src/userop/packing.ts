import {
  concatHex,
  toHex,
  type Hex,
} from "viem";

import type {
  UnsignedUserOperation,
  PackedUserOperation,
} from "./types.js";

import { validateGasParameters } from "./gas.js";

const MAX_UINT128 = (1n << 128n) - 1n;

export function packUint128Pair(
  high: bigint,
  low: bigint,
): Hex {
  if (
    high < 0n ||
    low < 0n ||
    high > MAX_UINT128 ||
    low > MAX_UINT128
  ) {
    throw new Error("Value exceeds uint128 range");
  }

  return concatHex([
    toHex(high, { size: 16 }),
    toHex(low, { size: 16 }),
  ]);
}

export function packUserOperation(
  userOp: UnsignedUserOperation,
  signature: Hex = "0x",
): PackedUserOperation {
  validateGasParameters(userOp);

  return {
    sender: userOp.sender,
    nonce: userOp.nonce,

    initCode: "0x",

    callData: userOp.callData,

    accountGasLimits: packUint128Pair(
      userOp.verificationGasLimit,
      userOp.callGasLimit,
    ),

    preVerificationGas: userOp.preVerificationGas,

    gasFees: packUint128Pair(
      userOp.maxPriorityFeePerGas,
      userOp.maxFeePerGas,
    ),

    paymasterAndData: "0x",

    signature,
  };
}