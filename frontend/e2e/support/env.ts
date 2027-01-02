const PORT = 3100;

export const SITE = `http://localhost:${PORT}`;
export const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://ippo:ippo@localhost:5432/ippo_e2e";
export const AUTH_SECRET = "e2e-only-secret-that-is-at-least-32-characters";

// The tests create learners and sessions in this database, so it can never be a shared one.
if (!["localhost", "127.0.0.1"].includes(new URL(DATABASE_URL).hostname)) {
  throw new Error("The browser tests only run against a local database. Check E2E_DATABASE_URL.");
}

/** What the built site runs with. Every service is set to a fake, or a developer's own .env.local would
 *  fill it in with a real one. */
export const SITE_ENV = {
  PORT: String(PORT),
  DATABASE_URL,
  BETTER_AUTH_SECRET: AUTH_SECRET,
  BETTER_AUTH_URL: SITE,
  WEB_ORIGIN: SITE,
  EXTENSION_ORIGIN: "chrome-extension://gefjiofhffojfdnlieagklmjaembaolh",
  GOOGLE_CLIENT_ID: "e2e-client-id",
  GOOGLE_CLIENT_SECRET: "e2e-client-secret",
  GOOGLE_TRANSLATE_API_KEY: "e2e-not-a-key",
  TUTOR_URL: "http://localhost:9",
  TUTOR_SECRET: AUTH_SECRET,
  WAITLIST_OPEN: "",
  NEXT_PUBLIC_API_URL: SITE,
  NEXT_PUBLIC_TUTOR_API: "",
  NEXT_PUBLIC_JP_ASSETS_URL: "",
};
