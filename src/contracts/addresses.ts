import { env } from "../config/env.js";

export const addresses = Object.freeze({
  entryPoint: env.ENTRY_POINT_ADDRESS,
  invoicePayment: env.INVOICE_PAYMENT_ADDRESS,
  paymentToken: env.PAYMENT_TOKEN_ADDRESS,

  smartAccount: env.SMART_ACCOUNT_ADDRESS,
  owner: env.OWNER_ADDRESS,
  agent: env.AGENT_ADDRESS,
});