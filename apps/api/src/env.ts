import { z } from "zod";

const optionalSecret = z
  .string()
  .optional()
  .transform((value) => value || undefined);

export const env = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url(),
    SARVAM_API_KEY: optionalSecret,
  })
  .parse(process.env);
