import { publicClient } from "../clients/publicClient.js";
import { addresses } from "../contracts/addresses.js";
import { entryPointAbi } from "../contracts/abis.js";

export async function getAccountNonce(): Promise<bigint> {
  return publicClient.readContract({
    address: addresses.entryPoint,
    abi: entryPointAbi,
    functionName: "getNonce",
    args: [addresses.smartAccount, 0n],
  });
}

export async function getAccountDeposit(): Promise<bigint> {
  return publicClient.readContract({
    address: addresses.entryPoint,
    abi: entryPointAbi,
    functionName: "balanceOf",
    args: [addresses.smartAccount],
  });
}

export async function getAccountBalance(): Promise<bigint> {
  return publicClient.getBalance({
    address: addresses.smartAccount,
  });
}