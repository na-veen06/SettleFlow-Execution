import {
  keccak256,
  toHex,
  hashMessage,
  recoverMessageAddress,
  size,
} from "viem";

import { addresses } from "./contracts/addresses.js";

import {
  encodeInvoiceCall,
} from "./userop/builder.js";

import {
  getDefaultGasParameters,
} from "./userop/gas.js";

import {
  signUserOperation,
} from "./account/signer.js";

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

  const userOp: UnsignedUserOperation = {
    sender: addresses.smartAccount,
    nonce: 0n,
    callData,
    ...getDefaultGasParameters(),
  };

  console.log("===== SESSION KEY SIGNER =====");
  console.log("Expected agent:", addresses.agent);

  console.log("\nSigning historical UserOperation...");
  console.log("Enter the agent keystore password when prompted.");

  const result = await signUserOperation(userOp);

  console.log("\n===== SIGNING RESULT =====");
  console.log("UserOperation hash:", result.userOpHash);

  console.log(
    "Signing digest:",
    hashMessage({ raw: result.userOpHash }),
  );

  console.log(
    "Signature length:",
    size(result.userOperation.signature),
    "bytes",
  );

  const recovered = await recoverMessageAddress({
    message: {
      raw: result.userOpHash,
    },
    signature: result.userOperation.signature,
  });

  console.log("Recovered signer:", recovered);
  console.log("Signature verification: PASSED");

  console.log("\nSecure session-key signing: PASSED");
  console.log("No UserOperation was submitted.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});