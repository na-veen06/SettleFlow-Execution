import { publicClient } from "../clients/publicClient.js";

import { addresses } from "../contracts/addresses.js";

import { entryPointAbi } from "../contracts/abis.js";

export async function getAccountNonce(blockNumber?: bigint): Promise<bigint> {
  return publicClient.readContract({
    address: addresses.entryPoint,

    abi: entryPointAbi,

    functionName: "getNonce",

    args: [addresses.smartAccount, BigInt(0)],

    blockNumber,
  });
}

export async function getAccountDeposit(blockNumber?: bigint): Promise<bigint> {
  return publicClient.readContract({
    address: addresses.entryPoint,

    abi: entryPointAbi,

    functionName: "balanceOf",

    args: [addresses.smartAccount],

    blockNumber,
  });
}

export async function getAccountBalance(blockNumber?: bigint): Promise<bigint> {
  return publicClient.getBalance({
    address: addresses.smartAccount,

    blockNumber,
  });
}
