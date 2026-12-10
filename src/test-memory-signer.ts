import {
  hashMessage,
  recoverMessageAddress,
  isAddressEqual,
} from "viem";

import {
  unlockAgentSigner,
  lockAgentSigner,
  hasUnlockedSigner,
  signWithUnlockedAgent,
} from "./account/memorySigner.js";

import { addresses } from "./contracts/addresses.js";

import { readPassword } from "./utils/password.js";

async function main() {
  console.log("===== SETTLEFLOW MEMORY SIGNER TEST =====");

  try {
    await unlockAgentSigner(
      await readPassword(),
    );

    console.log("Agent unlocked:", hasUnlockedSigner());
    console.log("Expected agent:", addresses.agent);

    for (let index = 1; index <= 2; index++) {
      const message = `SettleFlow signer test ${index}`;

      const digest = hashMessage(message);

      const signature =
        await signWithUnlockedAgent(digest);

      const recoveredAddress =
        await recoverMessageAddress({
          message,
          signature,
        });

      const verified = isAddressEqual(
        recoveredAddress,
        addresses.agent,
      );

      if (!verified) {
        throw new Error("Agent signature verification failed");
      }

      console.log(`\nSignature ${index}:`);
      console.log("Recovered agent:", recoveredAddress);
      console.log("Verified:", verified);
    }
  } finally {
    lockAgentSigner();

    console.log("\nAgent locked:", !hasUnlockedSigner());
  }

  console.log("\nMemory signer test passed.");
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Signer test failed",
  );

  process.exitCode = 1;
});
