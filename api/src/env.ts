import { z } from "zod";

const envSchema = z
  .object({
    DATABASE_URL: z.url(),
    PORT: z.coerce.number().int().positive().default(3001),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    WEB_ORIGIN: z.url(),
    EXTENSION_ORIGIN: z.url().regex(/^chrome-extension:\/\/[a-p]{32}$/),
    TUTOR_URL: z.url().optional(),
    TUTOR_SECRET: z.string().min(32).optional(),
    GOOGLE_TRANSLATE_API_KEY: z.string().min(1).optional(),
    // Only the exact string "true" opens the waitlist; anything else keeps it closed.
    WAITLIST_OPEN: z
      .string()
      .optional()
      .transform((value) => value === "true"),
    TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  })
  .refine((env) => !env.WAITLIST_OPEN || Boolean(env.TURNSTILE_SECRET_KEY), {
    message: "TURNSTILE_SECRET_KEY is required while WAITLIST_OPEN=true",
    path: ["TURNSTILE_SECRET_KEY"],
  });

function parseEnv(source: Record<string, string | undefined>) {
  const result = z.safeParse(envSchema, source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export { parseEnv };
