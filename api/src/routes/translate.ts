import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { consume, type Limit, pruneRateLimits, refund } from "../rate-limit";
import { requireUser, type UserEnv } from "../session";
import { TRANSLATE_LANGUAGES } from "../translate-languages";
import type { Translate } from "../translator";
import type { RouteDeps } from "./deps";

export const TRANSLATE_DAILY: Limit = { max: 200, windowMs: 86_400_000 };

const MAX_BODY_BYTES = 8 * 1024;

const translateAsk = z.object({
  text: z.string().trim().min(1).max(300),
  to: z.enum(TRANSLATE_LANGUAGES),
});

export const translateRoutes = ({ auth, db, now, translate }: RouteDeps & { translate?: Translate }) =>
  new Hono<UserEnv>().use(requireUser(auth)).post(
    "/",
    async (c, next) => {
      if (!translate) return c.json({ error: "unavailable" } as const, 503);
      await next();
    },
    bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ error: "invalid" } as const, 400) }),
    zValidator("json", translateAsk, (result, c) => {
      if (!result.success) return c.json({ error: "invalid" } as const, 400);
    }),
    async (c) => {
      const { text, to } = c.req.valid("json");
      const key = `translate:${c.get("userId")}`;
      const at = now();

      await pruneRateLimits(db, at);
      const { allowed, retryAfter } = await consume(db, key, TRANSLATE_DAILY, at);
      if (!allowed) return c.json({ error: "rate_limited", retryAfter } as const, 429);

      const result = await translate!(text, to);
      if ("translation" in result) return c.json(result, 200);

      await refund(db, key).catch((error: unknown) => console.error("[api] translation refund failed", error));
      return c.json({ error: result.error }, result.error === "budget_exhausted" ? 503 : 502);
    },
  );
