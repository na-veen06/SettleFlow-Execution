import {
  formatEther,
  formatUnits,
  isHex,
  size,
} from "viem";

import {
  executeApprovedInvoice,
} from "./services/invoiceExecution.js";

async function main() {
  const approvalId = process.argv[2];

  if (
    !approvalId ||
    !isHex(approvalId, { strict: true }) ||
    size(approvalId) !== 32
  ) {
    throw new Error(
      "Usage: pnpm exec tsx src/execute-invoice.ts <approvalId>",
    );
  }

  console.log("===== SETTLEFLOW EXECUTION =====");
  console.log("Approval ID:", approvalId);

  const result =
    await executeApprovedInvoice(approvalId);

  console.log("\n===== EXECUTION RESULT =====");
  console.log("Status:", result.status);
  console.log("UserOperation:", result.userOpHash);
  console.log("Nonce:", result.nonce.toString());

  switch (result.status) {
    case "success":
      console.log(
        "Invoice ID:",
        result.invoice.invoiceId.toString(),
      );

      console.log(
        "Merchant:",
        result.invoice.merchant,
      );

      console.log(
        "Amount:",
        formatUnits(result.invoice.amount, 6),
        "tUSD8",
      );

      console.log(
        "Transaction:",
        result.invoice.transactionHash,
      );

      console.log(
        "Actual gas cost:",
        formatEther(result.invoice.actualGasCost),
        "tQDAY",
      );

      break;

    case "reverted":
      console.log(
        "Transaction:",
        result.transactionHash,
      );

      console.log(
        "Gas consumed:",
        formatEther(result.actualGasCost),
        "tQDAY",
      );

      process.exitCode = 1;
      break;

    case "pending":
      console.log("Reason:", result.reason);
      console.log(
        "Operation recorded for later reconciliation.",
      );

      break;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});