import { zValidator } from "@hono/zod-validator";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import type { Grade } from "ts-fsrs";
import { z } from "zod";
import { card, cardSchedule, reviewLog } from "../db/schema";
import { requireUser, type UserEnv } from "../session";
import { reviewSchedule } from "../srs";
import type { RouteDeps } from "./deps";

const reviewSchema = z.object({
  cardId: z.string().min(1),
  rating: z.int().min(1).max(4),
});

export const reviewRoutes = ({ auth, db, now }: RouteDeps) =>
  new Hono<UserEnv>()
    .use(requireUser(auth))
    .post("/", zValidator("json", reviewSchema), async (c) => {
      const { cardId, rating } = c.req.valid("json");
      const userId = c.var.userId;
      const at = now();
      const schedule = await db.transaction(async (tx) => {
        const [current] = await tx
          .select({ schedule: cardSchedule })
          .from(cardSchedule)
          .innerJoin(card, eq(card.id, cardSchedule.cardId))
          .where(and(eq(card.id, cardId), eq(card.userId, userId), isNull(card.deletedAt)))
          .for("update");
        if (!current) return null;
        const next = await reviewSchedule(current.schedule, rating as Grade, at);
        await tx.insert(reviewLog).values({
          id: crypto.randomUUID(),
          cardId,
          userId,
          rating,
          reviewedAt: at,
          elapsedDays: next.elapsedDays,
          scheduledDays: next.schedule.scheduledDays,
        });
        await tx.update(cardSchedule).set(next.schedule).where(eq(cardSchedule.cardId, cardId));
        return next.schedule;
      });
      if (!schedule) return c.json({ error: "card not found" }, 404);
      return c.json(
        {
          schedule: {
            due: schedule.due.toISOString(),
            reps: schedule.reps,
            lapses: schedule.lapses,
            state: schedule.state,
            stability: schedule.stability,
            difficulty: schedule.difficulty,
          },
        },
        201,
      );
    });
