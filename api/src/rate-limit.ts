import { lt, sql } from "drizzle-orm";
import { rateLimit } from "./db/schema";
import type { AppDatabase } from "./routes/deps";

export type Limit = { max: number; windowMs: number };

const DAY_MS = 86_400_000;

const at = (date: Date) => sql`${date.toISOString()}::timestamp`;

/**
 * Counts one hit against `key` and says whether it is within `limit`.
 * One atomic upsert, so concurrent serverless instances share the count:
 * an in-memory counter would reset on every cold start.
 */
export async function consume(db: AppDatabase, key: string, limit: Limit, now: Date) {
  const windowOpenedBefore = new Date(now.getTime() - limit.windowMs);
  const [row] = await db
    .insert(rateLimit)
    .values({ key, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${rateLimit.windowStart} <= ${at(windowOpenedBefore)} then 1 else ${rateLimit.count} + 1 end`,
        windowStart: sql`case when ${rateLimit.windowStart} <= ${at(windowOpenedBefore)} then ${at(now)} else ${rateLimit.windowStart} end`,
      },
    })
    .returning({ count: rateLimit.count });
  return row.count <= limit.max;
}

/** Drops counters older than a day, so the table only ever holds recent keys. */
export async function pruneRateLimits(db: AppDatabase, now: Date) {
  await db.delete(rateLimit).where(lt(rateLimit.windowStart, new Date(now.getTime() - DAY_MS)));
}

/**
 * The client IP as Vercel reports it. Vercel overwrites x-forwarded-for at its
 * edge, so a client can't spoof it there; behind another proxy this must change.
 */
export function clientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

/** HMAC-SHA256 of the IP, so the rate-limit table never stores the address itself. */
export async function hashIp(ip: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return Buffer.from(signature).toString("base64url");
}
