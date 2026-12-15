import { createApp } from "./app";
import { parseEnv } from "./env";
import { createServerDb, isDatabaseReachable } from "./db/client";
import { createAuth } from "./auth";

const env = parseEnv(process.env);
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
});
const server = Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

console.log(`[api] listening on ${server.url}`);
