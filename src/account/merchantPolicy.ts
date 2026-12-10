import { publicClient } from "../clients/publicClient.js";

import { addresses } from "../contracts/addresses.js";

import { invoicePaymentAbi } from "../contracts/abis.js";

import { ValidationError } from "./errors.js";

export interface MerchantPolicy {
  maxInvoiceAmount: bigint;
  dailyInvoiceValueLimit: bigint;
  dailyInvoiceCountLimit: bigint;

  currentDay: bigint;
  dailyInvoiceValue: bigint;
  dailyInvoiceCount: bigint;

  configured: boolean;
}

export async function getMerchantPolicy(
  blockNumber?: bigint,
): Promise<MerchantPolicy> {
  return publicClient.readContract({
    address: addresses.invoicePayment,

    abi: invoicePaymentAbi,

    functionName: "getMerchantPolicy",

    args: [addresses.smartAccount],

    blockNumber,
  });
}

export function validateMerchantPolicy(
  policy: MerchantPolicy,
  amount: bigint,
): void {
  if (amount <= BigInt(0)) {
    throw new ValidationError(
      "INVALID_INVOICE_AMOUNT",
      "Invoice amount must be positive",
    );
  }

  if (amount > policy.maxInvoiceAmount) {
    throw new ValidationError(
      "MERCHANT_INVOICE_AMOUNT_EXCEEDED",
      "Invoice exceeds the merchant's per-invoice limit",
    );
  }

  if (policy.dailyInvoiceCount >= policy.dailyInvoiceCountLimit) {
    throw new ValidationError(
      "MERCHANT_DAILY_COUNT_EXCEEDED",
      "Merchant daily invoice count limit exhausted",
    );
  }

  if (
    policy.dailyInvoiceValue > policy.dailyInvoiceValueLimit ||
    amount > policy.dailyInvoiceValueLimit - policy.dailyInvoiceValue
  ) {
    throw new ValidationError(
      "MERCHANT_DAILY_VALUE_EXCEEDED",
      "Invoice exceeds the remaining merchant daily value limit",
    );
  }
}
