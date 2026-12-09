export type ValidationErrorCode =
  | "SESSION_INACTIVE"
  | "SESSION_NOT_YET_VALID"
  | "SESSION_EXPIRED"
  | "INVALID_INVOICE_CONTRACT"
  | "INVALID_APPROVAL_ID"
  | "APPROVAL_NOT_FOUND"
  | "APPROVAL_NOT_APPROVED"
  | "APPROVAL_ALREADY_CONSUMED"
  | "APPROVAL_AGENT_MISMATCH"
  | "SESSION_VERSION_MISMATCH"
  | "INVALID_INVOICE_AMOUNT"
  | "INVOICE_AMOUNT_EXCEEDED"
  | "INVOICE_VALUE_EXCEEDED"
  | "INVOICE_COUNT_EXCEEDED"
  | "INVALID_DUE_DATE"
  | "INVALID_GAS_COST"
  | "GAS_COST_EXCEEDED"
  | "GAS_BUDGET_EXCEEDED"
  | "INSUFFICIENT_ACCOUNT_FUNDS";

export class ValidationError extends Error {
  constructor(
    public readonly code: ValidationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}