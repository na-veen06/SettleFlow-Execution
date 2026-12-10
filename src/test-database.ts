import { prisma } from "./database/client.js";

import { addresses } from "./contracts/addresses.js";

import { qdayAevum } from "./config/chain.js";

async function main() {
  try {
    await prisma.$connect();

    console.log("===== DATABASE CONNECTIVITY =====");

    const merchant = await prisma.merchant.findUnique({
      where: {
        chainId_smartAccountAddress: {
          chainId: qdayAevum.id,

          smartAccountAddress: addresses.smartAccount.toLowerCase(),
        },
      },
    });

    if (!merchant) {
      throw new Error("Configured merchant not found");
    }

    if (merchant.ownerAddress.toLowerCase() !== addresses.owner.toLowerCase()) {
      throw new Error("Merchant owner mismatch");
    }

    const approved = await prisma.invoiceDraft.findMany({
      where: {
        batch: {
          merchantId: merchant.id,
        },

        status: "APPROVED",
      },

      select: {
        id: true,
        externalReference: true,
        approvalId: true,
        amount: true,
        sessionVersion: true,
      },
    });

    console.log("Database connected: true");
    console.log("Merchant:", merchant.id);
    console.log("Smart account:", merchant.smartAccountAddress);
    console.log("Approved invoices:", approved.length);

    for (const invoice of approved) {
      console.log({
        reference: invoice.externalReference,
        approvalId: invoice.approvalId,
        amount: invoice.amount?.toFixed(0),
        sessionVersion: invoice.sessionVersion?.toString(),
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Database test failed",
  );

  process.exitCode = 1;
});
