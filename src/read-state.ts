import { formatEther, formatUnits, keccak256, toHex } from "viem";

import {
  getSessionState,
  getInvoiceApproval,
} from "./account/session.js";

import {
  getAccountNonce,
  getAccountBalance,
  getAccountDeposit,
} from "./userop/state.js";

import {
  getInvoiceCount,
  getInvoice,
  getPaymentToken,
  InvoiceStatus,
} from "./contracts/invoicePayment.js";

async function main() {
  const session = await getSessionState();

  console.log("===== SESSION STATE =====");
  console.log("Target:", session.invoiceContract);
  console.log("Version:", session.version.toString());
  console.log("Active:", session.active);

  console.log(
    "Valid after:",
    new Date(Number(session.validAfter) * 1000).toISOString(),
  );

  console.log(
    "Valid until:",
    new Date(Number(session.validUntil) * 1000).toISOString(),
  );

  console.log(
    "Maximum invoice:",
    formatUnits(session.maxInvoiceAmount, 6),
    "tUSD8",
  );

  console.log(
    "Remaining invoice value:",
    formatUnits(session.remainingInvoiceValue, 6),
    "tUSD8",
  );

  console.log(
    "Remaining invoice count:",
    session.remainingInvoiceCount.toString(),
  );

  console.log(
    "Maximum gas per operation:",
    formatEther(session.maxGasCostPerOperation),
    "tQDAY",
  );

  console.log(
    "Remaining gas budget:",
    formatEther(session.remainingGasBudget),
    "tQDAY",
  );

  const approvalId = keccak256(
    toHex("settleflow-test-invoice-001"),
  );

  const approval = await getInvoiceApproval(approvalId);

  console.log("\n===== INVOICE APPROVAL =====");
  console.log("Approval ID:", approval.approvalId);
  console.log("Agent:", approval.sessionKey);
  console.log("Version:", approval.sessionVersion.toString());
  console.log("Amount:", formatUnits(approval.amount, 6));
  console.log("Approved:", approval.approved);
  console.log("Consumed:", approval.consumed);

  console.log("\n===== ACCOUNT STATE =====");

  console.log(
    "Nonce:",
    (await getAccountNonce()).toString(),
  );

  console.log(
    "Balance:",
    formatEther(await getAccountBalance()),
    "tQDAY",
  );

  console.log(
    "EntryPoint deposit:",
    formatEther(await getAccountDeposit()),
    "tQDAY",
  );

  console.log("\n===== INVOICE PAYMENT =====");

  console.log("Payment token:", await getPaymentToken());

  const count = await getInvoiceCount();

  console.log("Invoice count:", count.toString());

  if (count > 0n) {
    const invoice = await getInvoice(1n);

    console.log("\n===== INVOICE #1 =====");
    console.log("ID:", invoice.id.toString());
    console.log("Merchant:", invoice.merchant);
    console.log("Amount:", formatUnits(invoice.amount, 6));
    console.log("Due date:", invoice.dueDate.toString());
    console.log("Payer:", invoice.payer);
    console.log("Status:", InvoiceStatus[invoice.status]);
  }

  console.log("\nAll state readers executed successfully.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});