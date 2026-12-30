import { createApp } from "../src/app";
import { createAuth } from "../src/auth";
import type { Database } from "../src/db/client";
import { createTestDb } from "../src/db/test-db";
import * as schema from "../src/db/schema";
import type { TutorUpstream } from "../src/routes/tutor";
import type { Translate } from "../src/translator";
import type { VerifyCaptcha } from "../src/captcha";
const WEB_ORIGIN = "http://localhost:3000";
const EXTENSION_ORIGIN = "chrome-extension://abcdefghijklmnop";
export const PASSING_CAPTCHA = "passing-captcha-token";

export const authAs = (user: { token: string }) => ({
  authorization: `Bearer ${user.token}`,
});

export async function createTestEnvironment({
  checkDatabase = async () => true,
  now = () => new Date(),
  waitlistOpen = false,
  verifyCaptcha = async (token) => token === PASSING_CAPTCHA,
  tutor,
  translate,
  database,
}: {
  checkDatabase?: () => Promise<boolean>;
  now?: () => Date;
  waitlistOpen?: boolean;
  verifyCaptcha?: VerifyCaptcha;
  tutor?: TutorUpstream;
  translate?: Translate;
  database?: Database;
} = {}) {
  const db = database ?? (await createTestDb());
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
      db,
      now,
      allowedOrigins: [WEB_ORIGIN, EXTENSION_ORIGIN],
      waitlistOpen,
      webOrigin: WEB_ORIGIN,
      ipHashSecret: "test-ip-hash-secret",
      verifyCaptcha,
      tutor,
      translate,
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

export function minedWord(override: Record<string, unknown> = {}) {
  return {
    itemId: "jmdict:1467640",
    ambiguous: false,
    word: "猫",
    reading: "ねこ",
    gloss: "cat",
    sentence: "猫が好きです",
    source: {
      kind: "youtube",
      title: "Cats of Tokyo",
      url: "https://www.youtube.com/watch?v=abc",
      position: "83",
    },
    ...override,
  };
}
