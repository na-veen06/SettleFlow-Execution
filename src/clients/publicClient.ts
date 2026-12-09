import { createPublicClient, http } from "viem";

import { qdayAevum } from "../config/chain.js";
import { env } from "../config/env.js";

export const publicClient = createPublicClient({
  chain: qdayAevum,

  transport: http(env.QDAY_RPC_URL, {
    timeout: 30_000,
    retryCount: 3,
    retryDelay: 1_000,
  }),
});