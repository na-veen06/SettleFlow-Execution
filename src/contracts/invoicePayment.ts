import { publicClient } from "../clients/publicClient.js";
import { addresses } from "./addresses.js";
import { invoicePaymentAbi } from "./abis.js";

export enum InvoiceStatus {
  Pending = 0,
  Paid = 1,
  Cancelled = 2,
}

export async function getInvoiceCount(): Promise<bigint> {
  return publicClient.readContract({
    address: addresses.invoicePayment,
    abi: invoicePaymentAbi,
    functionName: "getInvoiceCount",
  });
}

export async function getInvoice(invoiceId: bigint) {
  return publicClient.readContract({
    address: addresses.invoicePayment,
    abi: invoicePaymentAbi,
    functionName: "getInvoice",
    args: [invoiceId],
  });
}

export async function getPaymentToken() {
  return publicClient.readContract({
    address: addresses.invoicePayment,
    abi: invoicePaymentAbi,
    functionName: "PAYMENT_TOKEN",
  });
}