import type { Address, Hex } from "viem";

export interface GasParameters {
  callGasLimit: bigint;
  verificationGasLimit: bigint;
  preVerificationGas: bigint;
  maxFeePerGas: bigint;
  maxPriorityFeePerGas: bigint;
}

export interface UnsignedUserOperation
  extends GasParameters {
  sender: Address;
  nonce: bigint;
  callData: Hex;
}

export interface SignedUserOperation
  extends UnsignedUserOperation {
  signature: Hex;
}

export interface PackedUserOperation {
  sender: Address;
  nonce: bigint;
  initCode: Hex;
  callData: Hex;
  accountGasLimits: Hex;
  preVerificationGas: bigint;
  gasFees: Hex;
  paymasterAndData: Hex;
  signature: Hex;
}