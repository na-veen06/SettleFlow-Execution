import { describe, expect, it } from "vitest";

import { keccak256, toHex, zeroAddress, zeroHash } from "viem";

import { addresses } from "../src/contracts/addresses.js";

import {
  validateApprovalId,
  validateSession,
  validateInvoiceApproval,
  validateGasBudget,
} from "../src/account/validation.js";

import type { SessionState, InvoiceApproval } from "../src/account/session.js";

const NOW = 1796811000n;

const APPROVAL_ID = keccak256(toHex("test-invoice-001"));

function createSession(): SessionState {
  return {
    invoiceContract: addresses.invoicePayment,
    validAfter: NOW - 3600n,
    validUntil: NOW + 86400n,

    maxInvoiceAmount: 500000000n,
    remainingInvoiceValue: 5000000000n,
    remainingInvoiceCount: 20n,

    maxGasCostPerOperation: 3000000000000000n,
    remainingGasBudget: 10000000000000000n,

    active: true,
    version: 1n,
  };
}

function createApproval(): InvoiceApproval {
  return {
    approvalId: APPROVAL_ID,
    sessionKey: addresses.agent,
    sessionVersion: 1n,
    amount: 150000000n,
    dueDate: NOW + 604800n,
    approved: true,
    consumed: false,
  };
}

describe("Approval ID validation", () => {
  it("accepts a valid approval ID", () => {
    expect(() => validateApprovalId(APPROVAL_ID)).not.toThrow();
  });

  it("rejects a zero approval ID", () => {
    expect(() => validateApprovalId(zeroHash)).toThrow();
  });

  it("rejects an incorrectly sized approval ID", () => {
    expect(() => validateApprovalId("0x1234")).toThrow();
  });
});

describe("Session validation", () => {
  it("accepts an active valid session", () => {
    expect(() =>
      validateSession(createSession(), addresses.invoicePayment, NOW),
    ).not.toThrow();
  });

  it("rejects an inactive session", () => {
    const session = {
      ...createSession(),
      active: false,
    };

    expect(() =>
      validateSession(session, addresses.invoicePayment, NOW),
    ).toThrow();
  });

  it("rejects a session that has not started", () => {
    const session = {
      ...createSession(),
      validAfter: NOW + 3600n,
    };

    expect(() =>
      validateSession(session, addresses.invoicePayment, NOW),
    ).toThrow();
  });

  it("rejects an expired session", () => {
    const session = {
      ...createSession(),
      validUntil: NOW - 1n,
    };

    expect(() =>
      validateSession(session, addresses.invoicePayment, NOW),
    ).toThrow();
  });

  it("rejects an unauthorized invoice contract", () => {
    const session = {
      ...createSession(),
      invoiceContract: zeroAddress,
    };

    expect(() =>
      validateSession(session, addresses.invoicePayment, NOW),
    ).toThrow();
  });
});

describe("Invoice approval validation", () => {
  function validate(approval = createApproval(), session = createSession()) {
    return validateInvoiceApproval(session, approval, addresses.agent, NOW);
  }

  it("accepts a valid approved invoice", () => {
    const invoice = validate();

    expect(invoice.approvalId).toBe(APPROVAL_ID);
    expect(invoice.amount).toBe(150000000n);
    expect(invoice.sessionVersion).toBe(1n);
  });

  it("rejects a nonexistent approval", () => {
    expect(() =>
      validate({
        ...createApproval(),
        sessionKey: zeroAddress,
      }),
    ).toThrow();
  });

  it("rejects an unapproved invoice", () => {
    expect(() =>
      validate({
        ...createApproval(),
        approved: false,
      }),
    ).toThrow();
  });

  it("rejects an already consumed approval", () => {
    expect(() =>
      validate({
        ...createApproval(),
        consumed: true,
      }),
    ).toThrow();
  });

  it("rejects an approval belonging to another agent", () => {
    expect(() =>
      validate({
        ...createApproval(),
        sessionKey: addresses.owner,
      }),
    ).toThrow();
  });

  it("rejects an outdated session version", () => {
    expect(() =>
      validate({
        ...createApproval(),
        sessionVersion: 0n,
      }),
    ).toThrow();
  });

  it("rejects a zero invoice amount", () => {
    expect(() =>
      validate({
        ...createApproval(),
        amount: 0n,
      }),
    ).toThrow();
  });

  it("rejects an amount above the per-invoice limit", () => {
    expect(() =>
      validate({
        ...createApproval(),
        amount: 500000001n,
      }),
    ).toThrow();
  });

  it("rejects an amount above the remaining value budget", () => {
    expect(() =>
      validate(createApproval(), {
        ...createSession(),
        remainingInvoiceValue: 100000000n,
      }),
    ).toThrow();
  });

  it("rejects an exhausted invoice count budget", () => {
    expect(() =>
      validate(createApproval(), {
        ...createSession(),
        remainingInvoiceCount: 0n,
      }),
    ).toThrow();
  });

  it("rejects an expired invoice due date", () => {
    expect(() =>
      validate({
        ...createApproval(),
        dueDate: NOW - 1n,
      }),
    ).toThrow();
  });

  it("accepts an invoice without a due date", () => {
    const invoice = validate({
      ...createApproval(),
      dueDate: 0n,
    });

    expect(invoice.dueDate).toBe(0n);
  });

  it("accepts an amount exactly equal to the maximum", () => {
    const invoice = validate({
      ...createApproval(),
      amount: 500000000n,
    });

    expect(invoice.amount).toBe(500000000n);
  });
});

describe("Session gas budget validation", () => {
  const MAX_COST = 1830000000000000n;
  const BALANCE = 20000000000000000n;
  const DEPOSIT = 0n;

  it("accepts a valid operation cost", () => {
    expect(() =>
      validateGasBudget(createSession(), MAX_COST, BALANCE, DEPOSIT),
    ).not.toThrow();
  });

  it("rejects zero operation cost", () => {
    expect(() =>
      validateGasBudget(createSession(), 0n, BALANCE, DEPOSIT),
    ).toThrow();
  });

  it("rejects cost above the per-operation limit", () => {
    expect(() =>
      validateGasBudget(createSession(), 3000000000000001n, BALANCE, DEPOSIT),
    ).toThrow();
  });

  it("rejects an insufficient remaining gas budget", () => {
    expect(() =>
      validateGasBudget(
        {
          ...createSession(),
          remainingGasBudget: 1000000000000000n,
        },
        MAX_COST,
        BALANCE,
        DEPOSIT,
      ),
    ).toThrow();
  });

  it("rejects insufficient account funds", () => {
    expect(() =>
      validateGasBudget(createSession(), MAX_COST, 0n, 0n),
    ).toThrow();
  });

  it("accepts sufficient EntryPoint deposit", () => {
    expect(() =>
      validateGasBudget(createSession(), MAX_COST, 0n, MAX_COST),
    ).not.toThrow();
  });

  it("considers both account balance and deposit", () => {
    expect(() =>
      validateGasBudget(
        createSession(),
        MAX_COST,
        1000000000000000n,
        830000000000000n,
      ),
    ).not.toThrow();
  });
});
