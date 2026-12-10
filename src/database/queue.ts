import { Prisma } from "@prisma/client";

import { prisma } from "./client.js";

import { addresses } from "../contracts/addresses.js";

import { qdayAevum } from "../config/chain.js";

const jobInclude = {
  draft: {
    include: {
      batch: {
        include: {
          merchant: true,
        },
      },
    },
  },
} satisfies Prisma.ExecutionInclude;

export type ExecutionJob = Prisma.ExecutionGetPayload<{
  include: typeof jobInclude;
}>;

const accountScope = {
  chainId: qdayAevum.id,

  smartAccount: addresses.smartAccount.toLowerCase(),

  agentAddress: addresses.agent.toLowerCase(),
};

export async function claimNextJob(): Promise<ExecutionJob | null> {
  return prisma.$transaction(
    async (tx) => {
      // Recover unfinished work before
      // claiming another invoice.

      const unfinished = await tx.execution.findFirst({
        where: {
          ...accountScope,

          status: {
            in: ["PREPARING", "SUBMITTED", "PENDING"],
          },
        },

        orderBy: {
          createdAt: "asc",
        },

        include: jobInclude,
      });

      if (unfinished) {
        return unfinished;
      }

      const queued = await tx.execution.findFirst({
        where: {
          ...accountScope,

          status: "QUEUED",

          draft: {
            status: "EXECUTING",
          },
        },

        orderBy: [
          {
            createdAt: "asc",
          },
          {
            id: "asc",
          },
        ],

        include: jobInclude,
      });

      if (!queued) {
        return null;
      }

      const claimed = await tx.execution.updateMany({
        where: {
          id: queued.id,

          status: "QUEUED",
        },

        data: {
          status: "PREPARING",
        },
      });

      if (claimed.count !== 1) {
        return null;
      }

      return {
        ...queued,

        status: "PREPARING",
      };
    },

    {
      maxWait: 10_000,
      timeout: 30_000,
    },
  );
}
