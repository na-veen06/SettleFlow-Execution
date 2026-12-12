# SettleFlow Execution

The restricted ERC-4337 execution service for SettleFlow.

Main project: [SettleFlow-App](https://github.com/na-veen06/SettleFlow-App)

## Overview

The execution service processes merchant-approved invoice records through the QDay Aevum bundler.

It uses a dedicated restricted agent signer rather than requiring the merchant to sign every invoice creation transaction.

The service is deterministic execution infrastructure, not an unrestricted autonomous AI agent.

## Responsibilities

- Claim queued invoice execution jobs.
- Verify merchant approvals.
- Read current session permissions.
- Validate merchant issuance policies.
- Validate invoice and gas budgets.
- Construct and pack ERC-4337 UserOperations.
- Obtain the EntryPoint operation hash.
- Sign operations using the restricted agent.
- Persist operation references before submission.
- Submit operations to the QDay bundler.
- Reconcile bundler and blockchain results.
- Synchronize created invoices and execution records.

## Execution Lifecycle

```mermaid
flowchart TD
    A[Queued Job] --> B[Claim Job]
    B --> C[Preflight Validation]
    C --> D[Construct UserOperation]
    D --> E[Final Validation]
    E --> F[Agent Signature]
    F --> G[Persist Operation Reference]
    G --> H[Submit to Bundler]
    H --> I{Execution Result}
    I -->|Success| J[Verify Invoice Events]
    J --> K[Synchronize Database]
    I -->|Uncertain| L[Reconcile Existing Operation]
    I -->|Reverted| M[Record Failure]
    L --> I
```

The execution service attempts to reconcile uncertain operations before creating new submissions.

## Technology Stack

- TypeScript
- Viem
- Ethers
- Prisma
- PostgreSQL
- Zod
- Vitest
- Foundry encrypted keystores
- ERC-4337 EntryPoint v0.7

## Installation

Prerequisites:

- Node.js 22.
- pnpm 12.26.0.
- Foundry.
- Linux or WSL with flock.
- Configured merchant smart account.
- Authorized agent keystore.
- Shared application PostgreSQL database.

```bash
git clone https://github.com/na-veen06/SettleFlow-Execution.git

cd SettleFlow-Execution

pnpm install --frozen-lockfile

cp .env.example .env
```

Configure the environment using `.env.example`.

The execution service must use the same database and compatible Prisma schema as SettleFlow-App.

```bash
pnpm exec prisma generate
```

Database migrations are maintained by the application repository.

## Running the Worker

```bash
pnpm worker
```

Unlock the encrypted agent keystore when prompted.

The worker continuously processes queued execution jobs while running.

The worker script uses flock to prevent multiple local worker processes from using the same lock file simultaneously.

## Testing

```bash
pnpm typecheck

pnpm test

pnpm test:database
```

Previously completed automated test runs passed 100 tests.

Test categories include gas calculations, operation packing, journal persistence, execution, merchant policies, validation and recovery.

## Network

| Parameter | Value |
|---|---|
| Network | QDay Aevum Testnet |
| Chain ID | 44005 |
| RPC | https://rpc-test.qday.info |
| Bundler | https://bundler.qday.info |
| EntryPoint | ERC-4337 v0.7 |

The environment template contains the demonstrated deployment addresses.

## Security

The agent signer is loaded from an encrypted Foundry keystore.

The service performs blockchain preflight validation before signing and submitting operations.

Smart contract permissions provide the final enforcement boundary.

Private keys, passwords, database credentials and execution journals must not be committed.

## Current Limitations

The current implementation uses one configured merchant, sequential execution, a local execution journal and manual keystore unlocking.

Production improvements include isolated signing infrastructure, durable transaction records, distributed execution coordination, comprehensive error classification and automated monitoring.

The execution service is intended for testnet demonstration.

## Related Repositories

- [Application](https://github.com/na-veen06/SettleFlow-App)
- [Smart Accounts](https://github.com/na-veen06/SettleFlow-Accounts)
- [Invoice Contracts](https://github.com/na-veen06/SettleFlow)