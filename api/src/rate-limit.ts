import { eq, lt, sql } from "drizzle-orm";
import { rateLimit } from "./db/schema";
import type { AppDatabase } from "./routes/deps";

export type Limit = { max: number; windowMs: number };

const DAY_MS = 86_400_000;

const at = (date: Date) => sql`${date.toISOString()}::timestamp`;

/** `retryAfter` is the whole seconds left until the window ends. */
export type Usage = { allowed: boolean; remaining: number; retryAfter: number };

/**
 * Counts one hit against `key` and says whether it is within `limit`. A refused
 * hit is not counted, so a refund always opens a place.
 * One atomic upsert, so concurrent serverless instances share the count:
 * an in-memory counter would reset on every cold start.
 */
export async function consume(db: AppDatabase, key: string, limit: Limit, now: Date): Promise<Usage> {
  const expired = sql`${rateLimit.windowStart} <= ${at(new Date(now.getTime() - limit.windowMs))}`;
  const retryAfter = (windowStart: Date) =>
    Math.max(0, Math.ceil((windowStart.getTime() + limit.windowMs - now.getTime()) / 1000));

  const [counted] = await db
    .insert(rateLimit)
    .values({ key, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimit.count} + 1 end`,
        windowStart: sql`case when ${expired} then ${at(now)} else ${rateLimit.windowStart} end`,
      },
      setWhere: sql`${expired} or ${rateLimit.count} < ${limit.max}`,
    })
    .returning({ count: rateLimit.count, windowStart: rateLimit.windowStart });
  if (counted) {
    return { allowed: true, remaining: limit.max - counted.count, retryAfter: retryAfter(counted.windowStart) };
  }

  const [full] = await db
    .select({ windowStart: rateLimit.windowStart })
    .from(rateLimit)
    .where(eq(rateLimit.key, key));
  return { allowed: false, remaining: 0, retryAfter: full ? retryAfter(full.windowStart) : 0 };
}

/** Gives back one hit that turned out not to count. */
export async function refund(db: AppDatabase, key: string) {
  await db
    .update(rateLimit)
    .set({ count: sql`greatest(${rateLimit.count} - 1, 0)` })
    .where(eq(rateLimit.key, key));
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
