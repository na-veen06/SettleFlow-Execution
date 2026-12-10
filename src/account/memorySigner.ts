import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, basename } from "node:path";

import { Wallet } from "ethers";

import {
  isAddressEqual,
  type Hex,
} from "viem";

import {
  privateKeyToAccount,
  type PrivateKeyAccount,
} from "viem/accounts";

import { env } from "../config/env.js";
import { addresses } from "../contracts/addresses.js";

let signer: PrivateKeyAccount | null = null;

export function hasUnlockedSigner(): boolean {
  return signer !== null;
}

export async function unlockAgentSigner(
  password: string,
): Promise<void> {
  if (signer) {
    throw new Error("Agent signer is already unlocked");
  }

  const keystoreName = env.AGENT_KEYSTORE_NAME;

  if (
    basename(keystoreName) !== keystoreName ||
    keystoreName === "." ||
    keystoreName === ".."
  ) {
    throw new Error("Invalid agent keystore name");
  }

  const keystorePath = join(
    homedir(),
    ".foundry",
    "keystores",
    keystoreName,
  );

  const encryptedJson = await readFile(
    keystorePath,
    "utf8",
  );

  const wallet = await Wallet.fromEncryptedJson(
    encryptedJson,
    password,
  );

  const account = privateKeyToAccount(
    wallet.privateKey as Hex,
  );

  if (!isAddressEqual(account.address, addresses.agent)) {
    throw new Error(
      "Keystore does not belong to the configured agent",
    );
  }

  signer = account;
}

export async function signWithUnlockedAgent(
  digest: Hex,
): Promise<Hex> {
  if (!signer) {
    throw new Error("Agent signer is locked");
  }

  return signer.sign({
    hash: digest,
  });
}

export function lockAgentSigner(): void {
  signer = null;
}
