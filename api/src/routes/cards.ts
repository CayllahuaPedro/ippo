import { zValidator } from "@hono/zod-validator";
import { and, asc, eq, gt, isNull, lte, min } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { card, cardSchedule, sourceKind } from "../db/schema";
import { deckIdOfCard, deckTitleOf } from "../deck";
import { requireUser, type UserEnv } from "../session";
import { cardState, newSchedule, previewSchedule } from "../srs";
import type { RouteDeps } from "./deps";

const ITEM_ID = /^jmdict:\d+$/;
const DUE_LIMIT = 200;

const mineSchema = z.object({
  itemId: z.string().regex(ITEM_ID),
  ambiguous: z.boolean().default(false),
  word: z.string().trim().min(1).max(100),
  reading: z.string().trim().max(100),
  gloss: z.string().trim().max(2000),
  sentence: z.string().trim().max(1000),
  source: z.object({
    kind: z.enum(sourceKind.enumValues),
    title: z.string().trim().max(500),
    url: z.url().max(2000),
    position: z.string().max(100).nullable().default(null),
  }),
});

type CardRow = typeof card.$inferSelect;

export const toCardView = (row: CardRow) => ({
  id: row.id,
  itemId: row.itemId,
  word: row.word,
  reading: row.reading,
  gloss: row.gloss,
  sentence: row.sentence,
  source: {
    kind: row.sourceKind,
    title: row.sourceTitle,
    url: row.sourceUrl,
    position: row.sourcePosition,
  },
  createdAt: row.createdAt.toISOString(),
});

export const cardRoutes = ({ auth, db, now }: RouteDeps) => {
  const ownedBy = (userId: string) => and(eq(card.userId, userId), isNull(card.deletedAt));

  const scheduled = () =>
    db.select({ card, schedule: cardSchedule }).from(card).innerJoin(cardSchedule, eq(cardSchedule.cardId, card.id));

  async function dueEverywhere(userId: string, at: Date) {
    const rows = await scheduled()
      .where(and(ownedBy(userId), lte(cardSchedule.due, at)))
      .orderBy(asc(cardSchedule.due))
      .limit(DUE_LIMIT);
    const [next] = await db
      .select({ due: min(cardSchedule.due) })
      .from(card)
      .innerJoin(cardSchedule, eq(cardSchedule.cardId, card.id))
      .where(and(ownedBy(userId), gt(cardSchedule.due, at)));
    return { rows, next: next?.due ?? null, deck: null };
  }

  async function dueInDeck(userId: string, deckId: string, at: Date) {
    const all = await scheduled().where(ownedBy(userId)).orderBy(asc(cardSchedule.due));
    const inDeck = all.filter(
      (r) => deckIdOfCard({ kind: r.card.sourceKind, url: r.card.sourceUrl }) === deckId,
    );
    if (inDeck.length === 0) return null;
    const latest = inDeck.reduce((a, b) => (b.card.createdAt > a.card.createdAt ? b : a)).card;
    return {
      rows: inDeck.filter((r) => r.schedule.due <= at).slice(0, DUE_LIMIT),
      next: inDeck.find((r) => r.schedule.due > at)?.schedule.due ?? null,
      deck: {
        id: deckId,
        title: deckTitleOf({ title: latest.sourceTitle, url: latest.sourceUrl }),
        kind: latest.sourceKind,
      },
    };
  }

  return new Hono<UserEnv>()
    .use(requireUser(auth))
    .get("/", zValidator("query", z.object({ itemId: z.string().optional() })), async (c) => {
      const { itemId } = c.req.valid("query");
      const rows = await db
        .select()
        .from(card)
        .where(and(ownedBy(c.var.userId), itemId ? eq(card.itemId, itemId) : undefined))
        .orderBy(asc(card.createdAt));
      return c.json({ cards: rows.map(toCardView) }, 200);
    })
    .get("/due", zValidator("query", z.object({ deck: z.string().max(64).optional() })), async (c) => {
      const at = now();
      const { deck } = c.req.valid("query");
      const due = deck ? await dueInDeck(c.var.userId, deck, at) : await dueEverywhere(c.var.userId, at);
      if (!due) return c.json({ error: "deck not found" }, 404);
      return c.json(
        {
          cards: await Promise.all(
            due.rows.map(async (r) => ({
              ...toCardView(r.card),
              due: r.schedule.due.toISOString(),
              state: cardState(r.schedule),
              intervals: await previewSchedule(r.schedule, at),
            })),
          ),
          nextDueAt: due.next ? due.next.toISOString() : null,
          deck: due.deck,
        },
        200,
      );
    })
    .post("/", zValidator("json", mineSchema), async (c) => {
      const body = c.req.valid("json");
      const userId = c.var.userId;
      const at = now();
      const created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(card)
          .values({
            id: crypto.randomUUID(),
            userId,
            itemId: body.itemId,
            itemAmbiguous: body.ambiguous,
            word: body.word,
            reading: body.reading,
            gloss: body.gloss,
            sentence: body.sentence,
            sourceKind: body.source.kind,
            sourceTitle: body.source.title,
            sourceUrl: body.source.url,
            sourcePosition: body.source.position,
            createdAt: at,
            updatedAt: at,
          })
          .onConflictDoNothing({ target: [card.userId, card.itemId] })
          .returning();
        if (row) await tx.insert(cardSchedule).values(await newSchedule(row.id, at));
        return row;
      });
      if (created) return c.json({ card: toCardView(created) }, 201);
      const [existing] = await db
        .select()
        .from(card)
        .where(and(eq(card.userId, userId), eq(card.itemId, body.itemId)));
      return c.json({ card: toCardView(existing!) }, 200);
    });
};
