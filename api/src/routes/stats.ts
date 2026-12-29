import { zValidator } from "@hono/zod-validator";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { card, cardSchedule, reviewLog } from "../db/schema";
import { deckIdOfCard } from "../deck";
import { requireUser, type UserEnv } from "../session";
import { cardState } from "../srs";
import { FORECAST_DAYS, forecastOf, HEATMAP_DAYS, heatmapOf, retentionOf } from "../stats";
import { studyDayQuery, studyDays, timeZoneOr } from "../study-day";
import type { RouteDeps } from "./deps";

const source = { kind: card.sourceKind, url: card.sourceUrl };

export const statsRoutes = ({ auth, db, now }: RouteDeps) =>
  new Hono<UserEnv>()
    .use(requireUser(auth))
    .get("/", zValidator("query", studyDayQuery.extend({ deck: z.string().max(64).optional() })), async (c) => {
      const { tz, deck } = c.req.valid("query");
      const userId = c.var.userId;
      const at = now();
      const timeZone = timeZoneOr(tz);
      const past = studyDays(at, timeZone, 1 - HEATMAP_DAYS, 0);
      const coming = studyDays(at, timeZone, 0, FORECAST_DAYS - 1);

      const [logged, scheduled] = await Promise.all([
        // A deleted card's reviews still happened, so they stay in the history.
        db
          .select({
            ...source,
            rating: reviewLog.rating,
            reviewedAt: reviewLog.reviewedAt,
            elapsedDays: reviewLog.elapsedDays,
            previousState: sql<number | null>`(${reviewLog.previousSchedule}->>'state')::int`,
            previousInterval: sql<number | null>`(${reviewLog.previousSchedule}->>'scheduledDays')::float8`,
          })
          .from(reviewLog)
          .innerJoin(card, eq(card.id, reviewLog.cardId))
          .where(and(eq(reviewLog.userId, userId), gte(reviewLog.reviewedAt, past[0]!.start))),
        db
          .select({ ...source, schedule: cardSchedule })
          .from(card)
          .innerJoin(cardSchedule, eq(cardSchedule.cardId, card.id))
          .where(and(eq(card.userId, userId), isNull(card.deletedAt))),
      ]);
      const inDeck = (row: Parameters<typeof deckIdOfCard>[0]) => !deck || deckIdOfCard(row) === deck;
      const reviews = logged.filter(inDeck);
      const cards = scheduled
        .filter(inDeck)
        .map(({ schedule }) => ({ due: schedule.due, state: cardState(schedule) }));

      return c.json(
        {
          heatmap: heatmapOf(reviews, past),
          forecast: forecastOf(cards, coming),
          retention: retentionOf(reviews, past),
        },
        200,
      );
    });
