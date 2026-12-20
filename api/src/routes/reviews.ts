import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import type { Grade } from "ts-fsrs";
import { z } from "zod";
import { card, cardSchedule, reviewLog } from "../db/schema";
import { requireUser, type UserEnv } from "../session";
import { cardState, fromStoredSchedule, reviewSchedule, toStoredSchedule } from "../srs";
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
      const result = await db.transaction(async (tx) => {
        const [current] = await tx
          .select({ schedule: cardSchedule })
          .from(cardSchedule)
          .innerJoin(card, eq(card.id, cardSchedule.cardId))
          .where(and(eq(card.id, cardId), eq(card.userId, userId), isNull(card.deletedAt)))
          .for("update");
        if (!current) return null;
        const next = await reviewSchedule(current.schedule, rating as Grade, at);
        const reviewId = crypto.randomUUID();
        await tx.insert(reviewLog).values({
          id: reviewId,
          cardId,
          userId,
          rating,
          reviewedAt: at,
          elapsedDays: next.elapsedDays,
          scheduledDays: next.schedule.scheduledDays,
          previousSchedule: toStoredSchedule(current.schedule),
        });
        await tx.update(cardSchedule).set(next.schedule).where(eq(cardSchedule.cardId, cardId));
        return { reviewId, schedule: next.schedule };
      });
      if (!result) return c.json({ error: "card not found" }, 404);
      const { reviewId, schedule } = result;
      return c.json(
        {
          reviewId,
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
    })
    .post("/:id/undo", async (c) => {
      const userId = c.var.userId;
      const outcome = await db.transaction(async (tx) => {
        const [log] = await tx
          .select({ id: reviewLog.id, cardId: reviewLog.cardId, previousSchedule: reviewLog.previousSchedule })
          .from(reviewLog)
          .innerJoin(card, eq(card.id, reviewLog.cardId))
          .where(and(eq(reviewLog.id, c.req.param("id")), eq(card.userId, userId), isNull(card.deletedAt)))
          .for("update");
        if (!log) return "missing" as const;
        const [latest] = await tx
          .select({ id: reviewLog.id })
          .from(reviewLog)
          .where(eq(reviewLog.cardId, log.cardId))
          .orderBy(desc(reviewLog.reviewedAt))
          .limit(1);
        if (latest?.id !== log.id || !log.previousSchedule) return "not undoable" as const;
        const restored = fromStoredSchedule(log.previousSchedule);
        await tx.update(cardSchedule).set(restored).where(eq(cardSchedule.cardId, log.cardId));
        await tx.delete(reviewLog).where(eq(reviewLog.id, log.id));
        return restored;
      });
      if (outcome === "missing") return c.json({ error: "review not found" }, 404);
      if (outcome === "not undoable") return c.json({ error: "not undoable" }, 409);
      return c.json({ schedule: { due: outcome.due.toISOString(), state: cardState(outcome) } });
    });
