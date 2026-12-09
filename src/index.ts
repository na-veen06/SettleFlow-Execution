import { formatEther } from "viem";

import { qdayAevum } from "./config/chain.js";
import { addresses } from "./contracts/addresses.js";
import { publicClient } from "./clients/publicClient.js";
import { bundlerClient } from "./clients/bundlerClient.js";

async function main() {
  console.log("===== SETTLEFLOW EXECUTION SERVICE =====");

  const chainId = await publicClient.getChainId();

  console.log("\n===== NETWORK =====");
  console.log("Network:", qdayAevum.name);
  console.log("Chain ID:", chainId);

  if (chainId !== qdayAevum.id) {
    throw new Error("Unexpected execution RPC chain ID");
  }

  const bundlerChainId = await bundlerClient.getChainId();

  console.log("Bundler chain ID:", bundlerChainId);

  if (bundlerChainId !== qdayAevum.id) {
    throw new Error("Unexpected bundler chain ID");
  }

  const entryPoints =
    await bundlerClient.getSupportedEntryPoints();

  console.log("\n===== BUNDLER =====");
  console.log("Supported EntryPoints:", entryPoints);

  const supported = entryPoints.some(
    (address) =>
      address.toLowerCase() ===
      addresses.entryPoint.toLowerCase(),
  );

  if (!supported) {
    throw new Error("Required EntryPoint is not supported");
  }

  console.log("\n===== SMART ACCOUNT =====");
  console.log("Address:", addresses.smartAccount);
  console.log("Owner:", addresses.owner);
  console.log("Agent:", addresses.agent);

  const balance = await publicClient.getBalance({
    address: addresses.smartAccount,
  });

  console.log("Balance:", formatEther(balance), "tQDAY");

  console.log("\n===== CONTRACT VERIFICATION =====");

  const contracts = {
    EntryPoint: addresses.entryPoint,
    InvoicePayment: addresses.invoicePayment,
    SmartAccount: addresses.smartAccount,
    PaymentToken: addresses.paymentToken,
  };

  for (const [name, address] of Object.entries(contracts)) {
    const code = await publicClient.getBytecode({ address });

    if (!code || code === "0x") {
      throw new Error(`${name} is not deployed`);
    }

    console.log(`${name}: Deployed`);
  }

  console.log("\nExecution service connectivity verified.");
}

main().catch((error: unknown) => {
  console.error("Execution service error:", error);
  process.exitCode = 1;
});