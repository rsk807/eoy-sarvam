import { z } from "zod";

const optionalSecret = z
  .string()
  .optional()
  .transform((value) => value || undefined);

export const env = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url(),
    /** The domain that passkeys belong to, without https://. Changing it makes every passkey useless. */
    PASSKEY_DOMAIN: z.string().min(1),
    /** Turn on only behind a proxy that sets X-Real-IP itself. Otherwise callers could fake their address. */
    BEHIND_PROXY: z.stringbool().default(false),
    SARVAM_API_KEY: optionalSecret,
  })
  .parse(process.env);
