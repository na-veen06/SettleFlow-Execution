import {
  formatEther,
  keccak256,
  toHex,
  size,
} from "viem";

import { addresses } from "./contracts/addresses.js";

import {
  encodeInvoiceCall,
} from "./userop/builder.js";

import {
  getDefaultGasParameters,
  calculateMaxGasCost,
} from "./userop/gas.js";

import {
  packUserOperation,
} from "./userop/packing.js";

import {
  getUserOperationHash,
} from "./userop/hash.js";

import type {
  UnsignedUserOperation,
} from "./userop/types.js";

async function main() {
  const approvalId = keccak256(
    toHex("settleflow-test-invoice-001"),
  );

  const callData = encodeInvoiceCall({
    approvalId,
    sessionKey: addresses.agent,
    sessionVersion: 1n,
    amount: 150_000_000n,
    dueDate: 1797415945n,
  });

  const gas = getDefaultGasParameters();

  const userOp: UnsignedUserOperation = {
    sender: addresses.smartAccount,
    nonce: 0n,
    callData,
    ...gas,
  };

  const packed = packUserOperation(userOp);

  console.log("===== CALLDATA =====");
  console.log("Call data:", callData);
  console.log("Length:", size(callData), "bytes");

  if (size(callData) !== 164) {
    throw new Error("Unexpected calldata length");
  }

  console.log("\n===== PACKED GAS PARAMETERS =====");

  console.log(
    "Account gas limits:",
    packed.accountGasLimits,
  );

  console.log("Gas fees:", packed.gasFees);

  console.log("\n===== GAS COST =====");

  console.log(
    "Maximum gas cost:",
    calculateMaxGasCost(gas).toString(),
    "wei",
  );

  console.log(
    "Maximum gas cost:",
    formatEther(calculateMaxGasCost(gas)),
    "tQDAY",
  );

  console.log("\n===== USER OPERATION HASH =====");

  const hash = await getUserOperationHash(userOp);

  const expectedHash =
    "0xa1c1436a0c11620af54647174fa6dfc35f828d8843d5094380196cbdd73cf1e3";

  console.log("Generated:", hash);
  console.log("Expected: ", expectedHash);

  if (hash.toLowerCase() !== expectedHash) {
    throw new Error("UserOperation hash mismatch");
  }

  console.log("\nHistorical UserOperation reconstruction: PASSED");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});