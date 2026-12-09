import "dotenv/config";
import { z } from "zod";
import { getAddress, isAddress } from "viem";

const addressSchema = z
  .string()
  .refine((value) => isAddress(value), {
    message: "Invalid Ethereum address",
  })
  .transform((value) => getAddress(value));

const envSchema = z.object({
  QDAY_RPC_URL: z.url(),
  QDAY_BUNDLER_URL: z.url(),

  ENTRY_POINT_ADDRESS: addressSchema,
  INVOICE_PAYMENT_ADDRESS: addressSchema,
  PAYMENT_TOKEN_ADDRESS: addressSchema,

  SMART_ACCOUNT_ADDRESS: addressSchema,
  OWNER_ADDRESS: addressSchema,
  AGENT_ADDRESS: addressSchema,

  AGENT_KEYSTORE_NAME: z.string().min(1),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  throw new Error(
    `Invalid environment configuration:\n${z.prettifyError(
      result.error,
    )}`,
  );
}

export const env = result.data;