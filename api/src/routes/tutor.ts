import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Auth } from "../auth";
import { consume, type Limit, pruneRateLimits, refund } from "../rate-limit";
import { onStreamError } from "../refund-on-error";
import { requireUser, type UserEnv } from "../session";
import { tutorAsk } from "../tutor-ask";
import type { AppDatabase } from "./deps";

/** The private tutor service. Only this API holds its secret, so only a
 *  signed-in learner's request ever reaches the model. */
export type TutorUpstream = {
  url: string;
  secret: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
};

export const TUTOR_DAILY: Limit = { max: 50, windowMs: 86_400_000 };
export const TUTOR_REMAINING_HEADER = "x-tutor-remaining";

const MAX_BODY_BYTES = 64 * 1024;
const PASSED_HEADERS = ["content-type", "cache-control"];

type TutorDeps = { auth: Auth; db: AppDatabase; now: () => Date; tutor?: TutorUpstream };

export const tutorRoutes = ({ auth, db, now, tutor }: TutorDeps) =>
  new Hono<UserEnv>().use(requireUser(auth)).post(
    "/",
    async (c, next) => {
      if (!tutor) return c.json({ error: "the tutor is not configured" }, 503);
      await next();
    },
    bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ error: "too_large" } as const, 413) }),
    zValidator("json", tutorAsk, (result, c) => {
      if (!result.success) return c.json({ error: "invalid" } as const, 400);
    }),
    async (c) => {
      const { url, secret, fetch: send = fetch } = tutor!;
      const { signal } = c.req.raw;
      const key = `tutor:${c.get("userId")}`;
      const at = now();

      await pruneRateLimits(db, at);
      const { allowed, remaining, retryAfter } = await consume(db, key, TUTOR_DAILY, at);
      if (!allowed) return c.json({ error: "rate_limited", retryAfter } as const, 429);

      // A learner who cancels has already cost an answer; only our failures are free.
      const giveBack = async () => {
        if (signal.aborted) return;
        await refund(db, key).catch((error: unknown) => console.error("[api] tutor refund failed", error));
      };

      let answer: Response;
      try {
        answer = await send(`${url}/tutor`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-tutor-secret": secret },
          body: JSON.stringify(c.req.valid("json")),
          signal,
        });
      } catch {
        await giveBack();
        return c.json({ error: "the tutor could not be reached" }, 502);
      }
      if (!answer.ok) await giveBack();

      const headers = new Headers({ "x-accel-buffering": "no" });
      for (const name of PASSED_HEADERS) {
        const value = answer.headers.get(name);
        if (value) headers.set(name, value);
      }
      if (answer.ok) headers.set(TUTOR_REMAINING_HEADER, String(remaining));
      const body = answer.ok && answer.body ? onStreamError(answer.body, giveBack) : answer.body;
      return new Response(body, { status: answer.status, headers });
    },
  );
