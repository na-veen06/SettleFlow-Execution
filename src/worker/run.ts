import { setTimeout as sleep } from "node:timers/promises";

import { prisma } from "../database/client.js";

import { claimNextJob } from "../database/queue.js";

import { processExecutionJob } from "./processJob.js";

import { unlockAgentSigner, lockAgentSigner } from "../account/memorySigner.js";

import { readPassword } from "../utils/password.js";

import { addresses } from "../contracts/addresses.js";

import { qdayAevum } from "../config/chain.js";

import { publicClient } from "../clients/publicClient.js";

import { bundlerClient } from "../clients/bundlerClient.js";

let stopping = false;

function requestShutdown() {
  if (!stopping) {
    stopping = true;

    console.log("\nShutdown requested. Finishing current operation...");
  }
}

async function verifyNetwork() {
  const [chainId, bundlerChainId, entryPoints] = await Promise.all([
    publicClient.getChainId(),

    bundlerClient.getChainId(),

    bundlerClient.getSupportedEntryPoints(),
  ]);

  if (chainId !== qdayAevum.id || bundlerChainId !== qdayAevum.id) {
    throw new Error("Unexpected network configuration");
  }

  if (
    !entryPoints.some(
      (address) => address.toLowerCase() === addresses.entryPoint.toLowerCase(),
    )
  ) {
    throw new Error("Required EntryPoint is not supported");
  }
}

async function main() {
  console.log("===== SETTLEFLOW EXECUTION WORKER =====");

  try {
    await verifyNetwork();

    console.log("Network verified:", qdayAevum.name);

    await prisma.$connect();

    console.log("Database connected");

    await unlockAgentSigner(await readPassword());

    console.log("Agent unlocked:", addresses.agent);

    process.on("SIGINT", requestShutdown);
    process.on("SIGTERM", requestShutdown);

    console.log("Worker started");
    console.log("Waiting for execution jobs...");

    while (!stopping) {
      try {
        const job = await claimNextJob();

        if (!job) {
          await sleep(5_000);
          continue;
        }

        await processExecutionJob(job);

        await sleep(2_000);
      } catch (error) {
        // Stop on unexpected failures.
        // Do not proceed to another invoice
        // when execution state is uncertain.

        console.error(
          "Worker blocked:",

          error instanceof Error ? error.name : "UnknownError",
        );

        console.error(
          "Inspect the execution record and journal before restarting.",
        );

        process.exitCode = 1;

        stopping = true;
      }
    }
  } finally {
    lockAgentSigner();

    await prisma.$disconnect();

    console.log("Agent locked");
    console.log("Database disconnected");
    console.log("Worker stopped");
  }
}

main().catch((error: unknown) => {
  console.error(
    "Worker startup failed:",

    error instanceof Error ? error.name : "UnknownError",
  );

  process.exitCode = 1;
});
