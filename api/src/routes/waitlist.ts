import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import type { VerifyCaptcha } from "../captcha";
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
  // Turnstile tokens run up to 2048 characters.
  captchaToken: z.string().max(2048).optional(),
});

/** Per IP: plenty for a person retrying a typo, useless for a script. */
export const PER_IP: Limit = { max: 5, windowMs: 60 * 60_000 };
/**
 * Everyone together: caps how fast a botnet rotating IPs can fill the table.
 * Only posts that passed the captcha count, so bots can't use it up.
 */
export const GLOBAL: Limit = { max: 300, windowMs: 60 * 60_000 };

type WaitlistDeps = {
  db: AppDatabase;
  now: () => Date;
  open: boolean;
  /** The only origin allowed to post; the landing lives there. */
  webOrigin: string;
  /** Keys the IP hash; BETTER_AUTH_SECRET in production. */
  ipHashSecret: string;
  verifyCaptcha: VerifyCaptcha;
};

const joined = { status: "joined" } as const;

/**
 * Public, no session. Closed unless WAITLIST_OPEN=true, so merging this and
 * opening the waitlist are separate decisions. A repeat sign-up answers the
 * same as a new one: the response never reveals who is already on the list.
 *
 * Abuse controls, in order: a 4 KB body cap, a same-origin check, a per-IP
 * rate limit kept in Postgres, server-side validation, a honeypot that answers
 * bots as if they had joined without storing anything, a Turnstile captcha,
 * and a global rate limit.
 */
export const waitlistRoutes = ({
  db,
  now,
  open,
  webOrigin,
  ipHashSecret,
  verifyCaptcha,
}: WaitlistDeps) =>
  new Hono().post(
    "/",
    bodyLimit({ maxSize: 4096, onError: (c) => c.json({ error: "too_large" } as const, 413) }),
    async (c, next) => {
      if (c.req.header("origin") !== webOrigin) return c.json({ error: "forbidden" } as const, 403);
      if (!open) return c.json({ error: "closed" } as const, 403);
      const at = now();
      const ipKey = `waitlist:ip:${await hashIp(clientIp(c.req.raw.headers), ipHashSecret)}`;
      if (!(await consume(db, ipKey, PER_IP, at)).allowed) {
        return c.json({ error: "rate_limited" } as const, 429);
      }
      await pruneRateLimits(db, at);
      await next();
    },
    zValidator("json", waitlistSignUp, (result, c) => {
      if (!result.success) return c.json({ error: "invalid" } as const, 400);
    }),
    async (c) => {
      const { email, locale, company, captchaToken } = c.req.valid("json");
      if (company) return c.json(joined, 200);
      if (!captchaToken || !(await verifyCaptcha(captchaToken, clientIp(c.req.raw.headers)))) {
        return c.json({ error: "captcha" } as const, 403);
      }
      if (!(await consume(db, "waitlist:global", GLOBAL, now())).allowed) {
        return c.json({ error: "rate_limited" } as const, 429);
      }
      await db
        .insert(waitlist)
        .values({ email, locale, createdAt: now() })
        .onConflictDoNothing({ target: waitlist.email });
      return c.json(joined, 200);
    },
  );
