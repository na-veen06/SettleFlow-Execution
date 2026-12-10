import { spawn } from "node:child_process";

import {
  hasUnlockedSigner,
  signWithUnlockedAgent,
} from "./memorySigner.js";

import {
  hashMessage,
  isAddressEqual,
  isHex,
  size,
  recoverMessageAddress,
  type Hex,
} from "viem";

import { env } from "../config/env.js";
import { addresses } from "../contracts/addresses.js";

import { getUserOperationHash } from "../userop/hash.js";

import type {
  UnsignedUserOperation,
  SignedUserOperation,
} from "../userop/types.js";

export interface SignedOperationResult {
  userOpHash: Hex;
  userOperation: SignedUserOperation;
}

function signDigestWithKeystore(
  digest: Hex,
): Promise<Hex> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "cast",
      [
        "wallet",
        "sign",
        "--account",
        env.AGENT_KEYSTORE_NAME,
        "--no-hash",
        digest,
      ],
      {
        shell: false,
        stdio: ["inherit", "pipe", "inherit"],
      },
    );

    let output = "";

    child.stdout.setEncoding("utf8");

    child.stdout.on("data", (chunk: string) => {
      output += chunk;
    });

    child.on("error", reject);

    child.on("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            `Keystore signing failed with exit code ${code}`,
          ),
        );
        return;
      }

      const signature = output.trim();

      if (
        !isHex(signature, { strict: true }) ||
        size(signature) !== 65
      ) {
        reject(
          new Error("Invalid signature returned by cast"),
        );
        return;
      }

      resolve(signature);
    });
  });
}

export async function signUserOperation(
  userOp: UnsignedUserOperation,
): Promise<SignedOperationResult> {
  if (!isAddressEqual(userOp.sender, addresses.smartAccount)) {
    throw new Error("Unexpected UserOperation sender");
  }

  const userOpHash =
    await getUserOperationHash(userOp);

  const digest = hashMessage({
    raw: userOpHash,
  });

  const signature = hasUnlockedSigner()
    ? await signWithUnlockedAgent(digest)
    : await signDigestWithKeystore(digest);

  const recoveredAddress =
    await recoverMessageAddress({
      message: {
        raw: userOpHash,
      },
      signature,
    });

  if (
    !isAddressEqual(
      recoveredAddress,
      addresses.agent,
    )
  ) {
    throw new Error(
      "Signature does not belong to the authorized agent",
    );
  }

  return {
    userOpHash,

    userOperation: {
      ...userOp,
      signature,
    },
  };
}