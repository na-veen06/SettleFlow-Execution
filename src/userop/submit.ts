import {
  isAddressEqual,
  type Hex,
} from "viem";

import { bundlerClient } from "../clients/bundlerClient.js";
import { addresses } from "../contracts/addresses.js";

import type {
  SignedOperationResult,
} from "../account/signer.js";

export class SubmissionUncertainError extends Error {
  constructor(
    public readonly userOpHash: Hex,
    public readonly originalError: unknown,
  ) {
    super(
      `Submission outcome uncertain for ${userOpHash}`,
    );

    this.name = "SubmissionUncertainError";
  }
}

export async function submitUserOperation(
  signed: SignedOperationResult,
): Promise<Hex> {
  const { userOperation, userOpHash } = signed;

  if (
    !isAddressEqual(
      userOperation.sender,
      addresses.smartAccount,
    )
  ) {
    throw new Error("Unexpected UserOperation sender");
  }

  let returnedHash: Hex;

  try {
    returnedHash =
      await bundlerClient.sendUserOperation({
        ...userOperation,
        entryPointAddress: addresses.entryPoint,
      });
  } catch (error) {
    throw new SubmissionUncertainError(
      userOpHash,
      error,
    );
  }

  if (
    returnedHash.toLowerCase() !==
    userOpHash.toLowerCase()
  ) {
    throw new SubmissionUncertainError(
      userOpHash,
      new Error("Bundler returned an unexpected hash"),
    );
  }

  return returnedHash;
}