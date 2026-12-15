import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { card, cardSchedule } from "../db/schema";
import { decksOf } from "../deck";
import { requireUser, type UserEnv } from "../session";
import { cardState } from "../srs";
import type { RouteDeps } from "./deps";

export const deckRoutes = ({ auth, db, now }: RouteDeps) =>
  new Hono<UserEnv>().use(requireUser(auth)).get("/", async (c) => {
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
    return c.json({ decks: decksOf(cards, now()) }, 200);
  });
