import type { Hex } from "viem";

import { publicClient } from "../clients/publicClient.js";
import { addresses } from "../contracts/addresses.js";
import { entryPointAbi } from "../contracts/abis.js";

import { packUserOperation } from "./packing.js";

import type {
  UnsignedUserOperation,
} from "./types.js";

export async function getUserOperationHash(
  userOp: UnsignedUserOperation,
): Promise<Hex> {
  const packed = packUserOperation(userOp);

  return publicClient.readContract({
    address: addresses.entryPoint,
    abi: entryPointAbi,
    functionName: "getUserOpHash",
    args: [packed],
  });
}