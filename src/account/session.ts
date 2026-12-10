import type { Address, Hex } from "viem";

import { publicClient } from "../clients/publicClient.js";
import { addresses } from "../contracts/addresses.js";
import { smartAccountAbi } from "../contracts/abis.js";

export interface SessionState {
  invoiceContract: Address;
  validAfter: bigint;
  validUntil: bigint;
  maxInvoiceAmount: bigint;
  remainingInvoiceValue: bigint;
  remainingInvoiceCount: bigint;
  maxGasCostPerOperation: bigint;
  remainingGasBudget: bigint;
  active: boolean;
  version: bigint;
}

export interface InvoiceApproval {
  approvalId: Hex;
  sessionKey: Address;
  sessionVersion: bigint;
  amount: bigint;
  dueDate: bigint;
  approved: boolean;
  consumed: boolean;
}

export async function getSessionState(
  agent: Address = addresses.agent,
  atBlock?: bigint,
): Promise<SessionState> {
  const blockNumber = atBlock ?? (await publicClient.getBlockNumber());

  const [session, version] = await Promise.all([
    publicClient.readContract({
      address: addresses.smartAccount,
      abi: smartAccountAbi,
      functionName: "sessionKeys",
      args: [agent],
      blockNumber,
    }),

    publicClient.readContract({
      address: addresses.smartAccount,
      abi: smartAccountAbi,
      functionName: "sessionVersions",
      args: [agent],
      blockNumber,
    }),
  ]);

  const [
    invoiceContract,
    validAfter,
    validUntil,
    maxInvoiceAmount,
    remainingInvoiceValue,
    remainingInvoiceCount,
    maxGasCostPerOperation,
    remainingGasBudget,
    active,
  ] = session;

  return {
    invoiceContract,
    validAfter: BigInt(validAfter),
    validUntil: BigInt(validUntil),
    maxInvoiceAmount,
    remainingInvoiceValue,
    remainingInvoiceCount,
    maxGasCostPerOperation,
    remainingGasBudget,
    active,
    version,
  };
}

export async function getInvoiceApproval(
  approvalId: Hex,
  blockNumber?: bigint,
): Promise<InvoiceApproval> {
  const approval = await publicClient.readContract({
    address: addresses.smartAccount,

    abi: smartAccountAbi,

    functionName: "invoiceApprovals",

    args: [approvalId],

    blockNumber,
  });

  const [sessionKey, sessionVersion, amount, dueDate, approved, consumed] =
    approval;

  return {
    approvalId,
    sessionKey,
    sessionVersion,
    amount,
    dueDate,
    approved,
    consumed,
  };
}
