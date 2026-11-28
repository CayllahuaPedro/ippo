import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().positive().default(3001),
});

function parseEnv(source: Record<string, string | undefined>) {
  const result = z.safeParse(envSchema, source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data
}

export { parseEnv };
