import { createAppFromEnv } from "./runtime";

const { app, env } = createAppFromEnv(process.env);
const server = Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

console.log(`[api] listening on ${server.url}`);
