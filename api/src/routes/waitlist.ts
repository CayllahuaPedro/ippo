import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { waitlist } from "../db/schema";
import { clientIp, consume, hashIp, type Limit, pruneRateLimits } from "../rate-limit";
import type { AppDatabase } from "./deps";

export const waitlistSignUp = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email().max(254)),
  locale: z.enum(["en", "es"]),
  // Honeypot: a field people never see. Anything in it means a bot filled the form.
  company: z.string().max(200).optional(),
});

/** Per IP: plenty for a person retrying a typo, useless for a script. */
export const PER_IP: Limit = { max: 5, windowMs: 60 * 60_000 };
/** Everyone together: caps how fast a botnet rotating IPs can fill the table. */
export const GLOBAL: Limit = { max: 300, windowMs: 60 * 60_000 };

type WaitlistDeps = {
  db: AppDatabase;
  now: () => Date;
  open: boolean;
  /** The only origin allowed to post; the landing lives there. */
  webOrigin: string;
  /** Keys the IP hash; BETTER_AUTH_SECRET in production. */
  ipHashSecret: string;
};

const joined = { status: "joined" } as const;

/**
 * Public, no session. Closed unless WAITLIST_OPEN=true, so merging this and
 * opening the waitlist are separate decisions. A repeat sign-up answers the
 * same as a new one: the response never reveals who is already on the list.
 *
 * Abuse controls, in order: a 1 KB body cap, a same-origin check, a per-IP
 * and a global rate limit kept in Postgres, server-side validation, and a
 * honeypot that answers bots as if they had joined without storing anything.
 */
export const waitlistRoutes = ({ db, now, open, webOrigin, ipHashSecret }: WaitlistDeps) =>
  new Hono().post(
    "/",
    bodyLimit({ maxSize: 1024, onError: (c) => c.json({ error: "too_large" } as const, 413) }),
    async (c, next) => {
      if (c.req.header("origin") !== webOrigin) return c.json({ error: "forbidden" } as const, 403);
      if (!open) return c.json({ error: "closed" } as const, 403);
      const at = now();
      const ipKey = `waitlist:ip:${await hashIp(clientIp(c.req.raw.headers), ipHashSecret)}`;
      if (!(await consume(db, ipKey, PER_IP, at))) {
        return c.json({ error: "rate_limited" } as const, 429);
      }
      if (!(await consume(db, "waitlist:global", GLOBAL, at))) {
        return c.json({ error: "rate_limited" } as const, 429);
      }
      await pruneRateLimits(db, at);
      await next();
    },
    zValidator("json", waitlistSignUp, (result, c) => {
      if (!result.success) return c.json({ error: "invalid" } as const, 400);
    }),
    async (c) => {
      const { email, locale, company } = c.req.valid("json");
      if (company) return c.json(joined, 200);
      await db
        .insert(waitlist)
        .values({ email, locale, createdAt: now() })
        .onConflictDoNothing({ target: waitlist.email });
      return c.json(joined, 200);
    },
  );
