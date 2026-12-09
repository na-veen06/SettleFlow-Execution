import { defineChain } from "viem";
import { env } from "./env.js";

export const qdayAevum = defineChain({
  id: 44005,

  name: "QDay Aevum Testnet",

  nativeCurrency: {
    name: "Test QDAY",
    symbol: "tQDAY",
    decimals: 18,
  },

  rpcUrls: {
    default: {
      http: [env.QDAY_RPC_URL],
    },
  },

  blockExplorers: {
    default: {
      name: "QDay Explorer",
      url: "https://explorer-test.qday.info",
    },
  },

  testnet: true,
});