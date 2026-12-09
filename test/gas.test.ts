import { describe, expect, it } from "vitest";

import {
  getDefaultGasParameters,
  calculateMaxGasCost,
  validateGasParameters,
} from "../src/userop/gas.js";

describe("UserOperation gas policy", () => {
  it("provides valid default gas parameters", () => {
    const gas = getDefaultGasParameters();

    expect(() =>
      validateGasParameters(gas),
    ).not.toThrow();
  });

  it("calculates the maximum operation cost", () => {
    const gas = getDefaultGasParameters();

    expect(calculateMaxGasCost(gas)).toBe(
      1830000000000000n,
    );
  });

  it("rejects negative gas limits", () => {
    const gas = {
      ...getDefaultGasParameters(),
      callGasLimit: -1n,
    };

    expect(() =>
      validateGasParameters(gas),
    ).toThrow();
  });

  it("rejects zero call gas limit", () => {
    const gas = {
      ...getDefaultGasParameters(),
      callGasLimit: 0n,
    };

    expect(() =>
      validateGasParameters(gas),
    ).toThrow();
  });

  it("rejects zero verification gas limit", () => {
    const gas = {
      ...getDefaultGasParameters(),
      verificationGasLimit: 0n,
    };

    expect(() =>
      validateGasParameters(gas),
    ).toThrow();
  });

  it("rejects zero maximum fee", () => {
    const gas = {
      ...getDefaultGasParameters(),
      maxFeePerGas: 0n,
      maxPriorityFeePerGas: 0n,
    };

    expect(() =>
      validateGasParameters(gas),
    ).toThrow();
  });

  it("rejects priority fee above maximum fee", () => {
    const gas = {
      ...getDefaultGasParameters(),
      maxFeePerGas: 1n,
      maxPriorityFeePerGas: 2n,
    };

    expect(() =>
      validateGasParameters(gas),
    ).toThrow();
  });

  it("rejects gas values exceeding uint120", () => {
    const gas = {
      ...getDefaultGasParameters(),
      callGasLimit: 1n << 120n,
    };

    expect(() =>
      validateGasParameters(gas),
    ).toThrow();
  });

  it("returns independent gas parameter objects", () => {
    const first = getDefaultGasParameters();
    const second = getDefaultGasParameters();

    first.callGasLimit = 1n;

    expect(second.callGasLimit).toBe(300000n);
  });
});