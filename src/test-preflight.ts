import { keccak256, toHex } from "viem";

import {
  prepareApprovedInvoice,
  validateExecutionGas,
} from "./services/preflight.js";

import { ValidationError } from "./account/errors.js";

async function main() {
  const approvalId = keccak256(
    toHex("settleflow-test-invoice-001"),
  );

  console.log("===== PREFLIGHT VALIDATION =====");
  console.log("Approval ID:", approvalId);

  try {
    await prepareApprovedInvoice(approvalId);

    throw new Error(
      "Consumed approval was incorrectly accepted",
    );
  } catch (error) {
    if (!(error instanceof ValidationError)) {
      throw error;
    }

    console.log("Execution rejected");
    console.log("Error code:", error.code);
    console.log("Reason:", error.message);

    if (error.code !== "APPROVAL_ALREADY_CONSUMED") {
      throw error;
    }

    console.log("Duplicate execution protection: PASSED");
  }

  console.log("\n===== GAS BUDGET VALIDATION =====");

  const validGasCost = 1830000000000000n;

  await validateExecutionGas(validGasCost);

  console.log("Valid gas cost: PASSED");

  try {
    await validateExecutionGas(4000000000000000n);

    throw new Error(
      "Excessive gas cost was incorrectly accepted",
    );
  } catch (error) {
    if (!(error instanceof ValidationError)) {
      throw error;
    }

    if (error.code !== "GAS_COST_EXCEEDED") {
      throw error;
    }

    console.log("Excessive gas cost rejected");
    console.log("Error code:", error.code);
    console.log("Gas limit protection: PASSED");
  }

  console.log("\nPreflight validation tests passed.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});