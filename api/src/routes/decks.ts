import { zValidator } from "@hono/zod-validator";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { card, cardSchedule, deckOptions } from "../db/schema";
import { deckIdOfCard, decksOf } from "../deck";
import { newCardAllowance } from "../daily-limit";
import { deckOptionsOf, deckOptionsSchema } from "../deck-options";
import { requireUser, type UserEnv } from "../session";
import { cardState } from "../srs";
import { studyDayQuery, studyDayStart, timeZoneOr } from "../study-day";
import type { RouteDeps } from "./deps";

export const deckRoutes = ({ auth, db, now }: RouteDeps) => {
  async function hasDeck(userId: string, deckId: string) {
    const sources = await db
      .selectDistinct({ kind: card.sourceKind, url: card.sourceUrl })
      .from(card)
      .where(and(eq(card.userId, userId), isNull(card.deletedAt)));
    return sources.some((source) => deckIdOfCard(source) === deckId);
  }

  return new Hono<UserEnv>()
    .use(requireUser(auth))
    .get("/", zValidator("query", studyDayQuery), async (c) => {
      const at = now();
      const rows = await db
        .select({
          kind: card.sourceKind,
          title: card.sourceTitle,
          url: card.sourceUrl,
          createdAt: card.createdAt,
          schedule: cardSchedule,
        })
        .from(card)
        .innerJoin(cardSchedule, eq(cardSchedule.cardId, card.id))
        .where(and(eq(card.userId, c.var.userId), isNull(card.deletedAt)));
      const cards = rows.map(({ schedule, ...source }) => ({
        ...source,
        due: schedule.due,
        state: cardState(schedule),
      }));
      const since = studyDayStart(at, timeZoneOr(c.req.valid("query").tz));
      const allowance = await newCardAllowance(db, c.var.userId, since);
      return c.json({ decks: decksOf(cards, at, allowance) }, 200);
    })
    .get("/:id/options", async (c) => {
      const deckId = c.req.param("id");
      if (!(await hasDeck(c.var.userId, deckId))) return c.json({ error: "deck not found" }, 404);
      const optionsOf = await deckOptionsOf(db, c.var.userId);
      return c.json({ options: optionsOf(deckId) }, 200);
    })
    .put("/:id/options", zValidator("json", deckOptionsSchema), async (c) => {
      const deckId = c.req.param("id");
      const userId = c.var.userId;
      if (!(await hasDeck(userId, deckId))) return c.json({ error: "deck not found" }, 404);
      const { newPerDay, showTimer } = c.req.valid("json");
      const updatedAt = now();
      await db
        .insert(deckOptions)
        .values({ userId, deckId, newPerDay, showTimer, updatedAt })
        .onConflictDoUpdate({
          target: [deckOptions.userId, deckOptions.deckId],
          set: { newPerDay, showTimer, updatedAt },
        });
      return c.json({ options: { newPerDay, showTimer } }, 200);
    });
};
