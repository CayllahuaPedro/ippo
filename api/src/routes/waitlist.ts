import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { waitlist } from "../db/schema";
import type { AppDatabase } from "./deps";

export const waitlistSignUp = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email().max(254)),
  locale: z.enum(["en", "es"]),
});

type WaitlistDeps = { db: AppDatabase; now: () => Date; open: boolean };

/**
 * Public, no session. Closed unless WAITLIST_OPEN=true, so merging this and
 * opening the waitlist are separate decisions. A repeat sign-up answers the
 * same as a new one: the response never reveals who is already on the list.
 */
export const waitlistRoutes = ({ db, now, open }: WaitlistDeps) =>
  new Hono().post(
    "/",
    zValidator("json", waitlistSignUp, (result, c) => {
      if (!result.success) return c.json({ error: "invalid" } as const, 400);
    }),
    async (c) => {
      if (!open) return c.json({ error: "closed" } as const, 403);
      const { email, locale } = c.req.valid("json");
      await db
        .insert(waitlist)
        .values({ email, locale, createdAt: now() })
        .onConflictDoNothing({ target: waitlist.email });
      return c.json({ status: "joined" } as const, 200);
    },
  );
