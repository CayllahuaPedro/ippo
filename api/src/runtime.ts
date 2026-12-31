import { createApp } from "./app";
import { turnstileVerifier } from "./captcha";
import { createAuth } from "./auth";
import { createServerDb, isDatabaseReachable } from "./db/client";
import { parseEnv } from "./env";
import type { TutorUpstream } from "./routes/tutor";
import { googleTranslator, type Translate } from "./translator";

type Env = ReturnType<typeof parseEnv>;

export function tutorFromEnv({ TUTOR_URL, TUTOR_SECRET }: Env): TutorUpstream | undefined {
  return TUTOR_URL && TUTOR_SECRET ? { url: TUTOR_URL, secret: TUTOR_SECRET } : undefined;
}

export function translateFromEnv({ GOOGLE_TRANSLATE_API_KEY }: Env): Translate | undefined {
  return GOOGLE_TRANSLATE_API_KEY ? googleTranslator(GOOGLE_TRANSLATE_API_KEY) : undefined;
}

export function createAppFromEnv(source: Record<string, string | undefined>) {
  const env = parseEnv(source);
  const db = createServerDb(env.DATABASE_URL);
  const auth = createAuth(db, {
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    webOrigin: env.WEB_ORIGIN,
    extensionOrigin: env.EXTENSION_ORIGIN,
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  });
  const app = createApp({
    db,
    checkDatabase: async () => isDatabaseReachable(db),
    auth,
    allowedOrigins: [env.WEB_ORIGIN, env.EXTENSION_ORIGIN],
    waitlistOpen: env.WAITLIST_OPEN,
    webOrigin: env.WEB_ORIGIN,
    ipHashSecret: env.BETTER_AUTH_SECRET,
    ...(env.TURNSTILE_SECRET_KEY && { verifyCaptcha: turnstileVerifier(env.TURNSTILE_SECRET_KEY) }),
    tutor: tutorFromEnv(env),
    translate: translateFromEnv(env),
  });
  return { app, env };
}
