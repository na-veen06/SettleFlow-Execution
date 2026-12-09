import {
  formatEther,
  formatUnits,
  keccak256,
  toHex,
} from "viem";

import {
  waitForOperationReceipt,
} from "./userop/receipt.js";

import {
  extractCreatedInvoice,
} from "./userop/events.js";

async function main() {
  const userOpHash =
    "0xa1c1436a0c11620af54647174fa6dfc35f828d8843d5094380196cbdd73cf1e3";

  const approvalId = keccak256(
    toHex("settleflow-test-invoice-001"),
  );

  console.log("===== RECEIPT MONITORING =====");
  console.log("UserOperation:", userOpHash);

  const result = await waitForOperationReceipt(
  userOpHash,
  30_000,
  5_000,
  0x507969n,
);

  console.log("Status:", result.status);

  if (result.status !== "success") {
    throw new Error(
      "Expected successful historical UserOperation",
    );
  }

  console.log("\n===== EXECUTION RECEIPT =====");

  console.log(
    "Transaction:",
    result.receipt.receipt.transactionHash,
  );

  console.log(
    "Gas used:",
    result.receipt.actualGasUsed.toString(),
  );

  console.log(
    "Gas cost:",
    formatEther(result.receipt.actualGasCost),
    "tQDAY",
  );

  const invoice = extractCreatedInvoice(
    result.receipt,
    approvalId,
  );

  console.log("\n===== RECONCILED INVOICE =====");

  console.log("Invoice ID:", invoice.invoiceId.toString());
  console.log("Merchant:", invoice.merchant);
  console.log("Agent:", invoice.sessionKey);
  console.log("Approval ID:", invoice.approvalId);

  console.log(
    "Amount:",
    formatUnits(invoice.amount, 6),
    "tUSD8",
  );

  console.log("Due date:", invoice.dueDate.toString());

  if (
    invoice.invoiceId !== 1n ||
    invoice.amount !== 150_000_000n ||
    invoice.dueDate !== 1797415945n
  ) {
    throw new Error("Unexpected invoice details");
  }

  console.log("\nReceipt monitoring: PASSED");
  console.log("Event extraction: PASSED");
  console.log("Invoice reconciliation: PASSED");
  console.log("No new UserOperation was submitted.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});