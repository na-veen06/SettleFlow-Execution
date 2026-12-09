import type { Hex } from "viem";

import type {
  extractCreatedInvoice,
} from "../userop/events.js";

export type CreatedInvoice = ReturnType<
  typeof extractCreatedInvoice
>;

export interface ExecutionReference {
  approvalId: Hex;
  userOpHash: Hex;
  fromBlock: bigint;
  nonce: bigint;
}

export type InvoiceExecutionResult =
  | (ExecutionReference & {
      status: "success";
      invoice: CreatedInvoice;
    })
  | (ExecutionReference & {
      status: "reverted";
      transactionHash: Hex;
      actualGasCost: bigint;
    })
  | (ExecutionReference & {
      status: "pending";
      reason: string;
    });