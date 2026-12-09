import { parseGwei } from "viem";

import type { GasParameters } from "./types.js";

const MAX_UINT120 = (1n << 120n) - 1n;

export const DEFAULT_GAS_PARAMETERS:
  Readonly<GasParameters> = Object.freeze({
    callGasLimit: 300_000n,
    verificationGasLimit: 250_000n,
    preVerificationGas: 60_000n,
    maxFeePerGas: parseGwei("3"),
    maxPriorityFeePerGas: parseGwei("2"),
  });

export function validateGasParameters(
  gas: GasParameters,
): void {
  const values = [
    gas.callGasLimit,
    gas.verificationGasLimit,
    gas.preVerificationGas,
    gas.maxFeePerGas,
    gas.maxPriorityFeePerGas,
  ];

  for (const value of values) {
    if (value < 0n || value > MAX_UINT120) {
      throw new Error("Gas parameter exceeds valid range");
    }
  }

  if (
    gas.callGasLimit === 0n ||
    gas.verificationGasLimit === 0n ||
    gas.preVerificationGas === 0n ||
    gas.maxFeePerGas === 0n
  ) {
    throw new Error("Required gas parameters must be positive");
  }

  if (gas.maxPriorityFeePerGas > gas.maxFeePerGas) {
    throw new Error(
      "Priority fee cannot exceed maximum fee",
    );
  }
}

export function calculateMaxGasCost(
  gas: GasParameters,
): bigint {
  validateGasParameters(gas);

  const totalGas =
    gas.callGasLimit +
    gas.verificationGasLimit +
    gas.preVerificationGas;

  return totalGas * gas.maxFeePerGas;
}

export function getDefaultGasParameters(): GasParameters {
  return { ...DEFAULT_GAS_PARAMETERS };
}