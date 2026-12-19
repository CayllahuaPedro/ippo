import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import * as schema from "./db/schema";

type AuthConfig = {
  baseURL: string;
  secret: string;
  webOrigin: string;
  extensionOrigin: string;
  google: { clientId: string; clientSecret: string };
};

const createAuth = (
  db: Parameters<typeof drizzleAdapter>[0],
  config: AuthConfig,
) =>
  betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema }),
    baseURL: config.baseURL,
    secret: config.secret,
    trustedOrigins: [config.webOrigin, config.extensionOrigin],
    socialProviders: { google: config.google },
    plugins: [bearer()],
    // Without a password, Better Auth only deletes from a session younger than session.freshAge (one day).
    user: { deleteUser: { enabled: true } },
    rateLimit: {
      enabled: true,
      // Shared across serverless instances; memory would reset per instance and cold start.
      storage: "database",
      modelName: "authRateLimit",
      window: 60,
      max: 100,
      customRules: { "/sign-in/social": { window: 60, max: 10 } },
    },
  });
export type Auth = ReturnType<typeof createAuth>;
export { createAuth };
