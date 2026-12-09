import { http } from "viem";
import { createBundlerClient } from "viem/account-abstraction";

import { qdayAevum } from "../config/chain.js";
import { env } from "../config/env.js";

export const bundlerClient = createBundlerClient({
  chain: qdayAevum,

  transport: http(env.QDAY_BUNDLER_URL, {
    timeout: 30_000,
    retryCount: 0,
  }),
});