import type { BrowserContext } from "@playwright/test";
import { createHmac, randomUUID } from "node:crypto";
import { createServerDb } from "../../../api/src/db/client";
import * as schema from "../../../api/src/db/schema";
import { AUTH_SECRET, DATABASE_URL, SITE } from "./env";

const ONE_HOUR_MS = 3_600_000;

/** Signs a new learner in without Google: it writes the session straight into the local test database and
 *  signs its cookie with the test secret. The site has no endpoint for this, so it cannot be done to it. */
export async function signIn(context: BrowserContext) {
  const db = createServerDb(DATABASE_URL);
  const id = randomUUID();
  const token = randomUUID();
  await db.insert(schema.user).values({ id, name: "Ana", email: `${id}@example.com` });
  await db
    .insert(schema.session)
    .values({ id: randomUUID(), token, userId: id, expiresAt: new Date(Date.now() + ONE_HOUR_MS) });

  const signature = createHmac("sha256", AUTH_SECRET).update(token).digest("base64");
  await context.addCookies([
    { name: "better-auth.session_token", value: encodeURIComponent(`${token}.${signature}`), url: SITE },
  ]);
}
