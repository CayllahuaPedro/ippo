import { createApp } from "../src/app";
import { createAuth } from "../src/auth";
import { createTestDb, type Database } from "../src/db/client";
import * as schema from "../src/db/schema";
const WEB_ORIGIN = "http://localhost:3000";
const EXTENSION_ORIGIN = "chrome-extension://abcdefghijklmnop";

export const authAs = (user: { token: string }) => ({
  authorization: `Bearer ${user.token}`,
});

export async function createTestEnvironment({
  checkDatabase = async () => true,
} = {}) {
  const db = await createTestDb();
  const auth = createAuth(db, {
    baseURL: "http://localhost:3001",
    secret: "a".repeat(32),
    webOrigin: WEB_ORIGIN,
    extensionOrigin: EXTENSION_ORIGIN,
    google: { clientId: "test-client-id", clientSecret: "test-client-secret" },
  });
  return {
    db,
    app: createApp({
      checkDatabase,
      auth,
      allowedOrigins: [WEB_ORIGIN, EXTENSION_ORIGIN],
    }),
  };
}

export async function createUserWithSession(db: Database, name = "Alice") {
  const id = crypto.randomUUID();
  const token = crypto.randomUUID();
  await db.insert(schema.user).values({ id, name, email: `${id}@example.com` });
  await db.insert(schema.session).values({
    id: crypto.randomUUID(),
    token,
    userId: id,
    expiresAt: new Date(Date.now() + 3_600_000),
  });
  return { id, name, email: `${id}@example.com`, token };
}
