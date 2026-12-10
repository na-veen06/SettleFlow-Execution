import { describe, expect, it } from "vitest";

import {
  validateMerchantPolicy,
  type MerchantPolicy,
} from "../src/account/merchantPolicy.js";

function createPolicy(): MerchantPolicy {
  return {
    maxInvoiceAmount: BigInt(1000000000),

    dailyInvoiceValueLimit: BigInt(10000000000),

    dailyInvoiceCountLimit: BigInt(100),

    currentDay: BigInt(20797),

    dailyInvoiceValue: BigInt(0),

    dailyInvoiceCount: BigInt(0),

    configured: true,
  };
}

describe("Merchant policy validation", () => {
  it("accepts a valid invoice", () => {
    expect(() =>
      validateMerchantPolicy(createPolicy(), BigInt(250000000)),
    ).not.toThrow();
  });

  it("rejects zero amount", () => {
    expect(() => validateMerchantPolicy(createPolicy(), BigInt(0))).toThrow();
  });

  it("rejects negative amount", () => {
    expect(() => validateMerchantPolicy(createPolicy(), BigInt(-1))).toThrow();
  });

  it("accepts the exact maximum invoice amount", () => {
    expect(() =>
      validateMerchantPolicy(createPolicy(), BigInt(1000000000)),
    ).not.toThrow();
  });

  it("rejects an amount above the merchant maximum", () => {
    expect(() =>
      validateMerchantPolicy(createPolicy(), BigInt(1000000001)),
    ).toThrow("Invoice exceeds the merchant's per-invoice limit");
  });

  it("accepts the exact remaining daily value", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          dailyInvoiceValue: BigInt(9750000000),
        },

        BigInt(250000000),
      ),
    ).not.toThrow();
  });

  it("rejects an exhausted daily value limit", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          dailyInvoiceValue: BigInt(10000000000),
        },

        BigInt(1),
      ),
    ).toThrow("Invoice exceeds the remaining merchant daily value limit");
  });

  it("rejects an invoice above remaining daily value", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          dailyInvoiceValue: BigInt(9900000000),
        },

        BigInt(250000000),
      ),
    ).toThrow();
  });

  it("accepts the final available invoice count", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          dailyInvoiceCount: BigInt(99),
        },

        BigInt(250000000),
      ),
    ).not.toThrow();
  });

  it("rejects exhausted daily invoice count", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          dailyInvoiceCount: BigInt(100),
        },

        BigInt(250000000),
      ),
    ).toThrow("Merchant daily invoice count limit exhausted");
  });

  it("handles a daily value limit lowered below existing usage", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          dailyInvoiceValueLimit: BigInt(1000000000),

          dailyInvoiceValue: BigInt(2000000000),
        },

        BigInt(1),
      ),
    ).toThrow();
  });

  it("handles a daily count limit lowered below existing usage", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          dailyInvoiceCountLimit: BigInt(10),

          dailyInvoiceCount: BigInt(20),
        },

        BigInt(250000000),
      ),
    ).toThrow();
  });

  it("accepts default policy for an unconfigured merchant", () => {
    expect(() =>
      validateMerchantPolicy(
        {
          ...createPolicy(),

          configured: false,
        },

        BigInt(250000000),
      ),
    ).not.toThrow();
  });
});
