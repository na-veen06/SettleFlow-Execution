import { describe, expect, it } from "vitest";

import {
  packUint128Pair,
  packUserOperation,
} from "../src/userop/packing.js";

import {
  getDefaultGasParameters,
} from "../src/userop/gas.js";

import type {
  UnsignedUserOperation,
} from "../src/userop/types.js";

function createOperation(): UnsignedUserOperation {
  return {
    sender: "0x1111111111111111111111111111111111111111",
    nonce: 0n,
    callData: "0x12345678",
    ...getDefaultGasParameters(),
  };
}

describe("ERC-4337 UserOperation packing", () => {
  it("packs two uint128 values correctly", () => {
    expect(packUint128Pair(1n, 2n)).toBe(
      "0x0000000000000000000000000000000100000000000000000000000000000002",
    );
  });

  it("supports the maximum uint128 value", () => {
    const max = (1n << 128n) - 1n;

    expect(packUint128Pair(max, max)).toBe(
      `0x${"ff".repeat(32)}`,
    );
  });

  it("rejects negative high values", () => {
    expect(() =>
      packUint128Pair(-1n, 0n),
    ).toThrow();
  });

  it("rejects negative low values", () => {
    expect(() =>
      packUint128Pair(0n, -1n),
    ).toThrow();
  });

  it("rejects uint128 overflow", () => {
    expect(() =>
      packUint128Pair(1n << 128n, 0n),
    ).toThrow();

    expect(() =>
      packUint128Pair(0n, 1n << 128n),
    ).toThrow();
  });

  it("packs account gas limits in the correct order", () => {
    const packed = packUserOperation(
      createOperation(),
    );

    expect(packed.accountGasLimits).toBe(
      "0x0000000000000000000000000003d090000000000000000000000000000493e0",
    );
  });

  it("packs gas fees in the correct order", () => {
    const packed = packUserOperation(
      createOperation(),
    );

    expect(packed.gasFees).toBe(
      "0x00000000000000000000000077359400000000000000000000000000b2d05e00",
    );
  });

  it("does not include factory deployment data", () => {
    const packed = packUserOperation(
      createOperation(),
    );

    expect(packed.initCode).toBe("0x");
  });

  it("does not include paymaster data", () => {
    const packed = packUserOperation(
      createOperation(),
    );

    expect(packed.paymasterAndData).toBe("0x");
  });

  it("preserves the operation fields", () => {
    const operation = createOperation();
    const packed = packUserOperation(operation);

    expect(packed.sender).toBe(operation.sender);
    expect(packed.nonce).toBe(operation.nonce);
    expect(packed.callData).toBe(operation.callData);

    expect(packed.preVerificationGas).toBe(
      operation.preVerificationGas,
    );
  });

  it("uses an empty signature by default", () => {
    const packed = packUserOperation(
      createOperation(),
    );

    expect(packed.signature).toBe("0x");
  });

  it("preserves a supplied signature", () => {
    const signature = "0x1234";

    const packed = packUserOperation(
      createOperation(),
      signature,
    );

    expect(packed.signature).toBe(signature);
  });

  it("rejects operations with invalid gas parameters", () => {
    const operation = {
      ...createOperation(),
      callGasLimit: -1n,
    };

    expect(() =>
      packUserOperation(operation),
    ).toThrow();
  });
});