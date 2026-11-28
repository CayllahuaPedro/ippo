import { createApp } from "./app";
import { parseEnv } from "./env";
import { createServerDb, isDatabaseReachable } from "./db/client";

const env = parseEnv(process.env);
const db = createServerDb(env.DATABASE_URL);
const app = createApp({ checkDatabase: () => isDatabaseReachable(db) });
const server = Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

console.log(`[api] listening on ${server.url}`);
