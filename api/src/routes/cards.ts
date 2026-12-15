import { zValidator } from "@hono/zod-validator";
import { and, asc, eq, gt, isNull, lte, min } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { card, cardSchedule, sourceKind } from "../db/schema";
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
    .get("/due", async (c) => {
      const at = now();
      const rows = await db
        .select({ card, schedule: cardSchedule })
        .from(card)
        .innerJoin(cardSchedule, eq(cardSchedule.cardId, card.id))
        .where(and(ownedBy(c.var.userId), lte(cardSchedule.due, at)))
        .orderBy(asc(cardSchedule.due))
        .limit(DUE_LIMIT);
      const [next] = await db
        .select({ due: min(cardSchedule.due) })
        .from(card)
        .innerJoin(cardSchedule, eq(cardSchedule.cardId, card.id))
        .where(and(ownedBy(c.var.userId), gt(cardSchedule.due, at)));
      return c.json(
        {
          cards: await Promise.all(
            rows.map(async (r) => ({
              ...toCardView(r.card),
              due: r.schedule.due.toISOString(),
              state: cardState(r.schedule),
              intervals: await previewSchedule(r.schedule, at),
            })),
          ),
          nextDueAt: next?.due ? next.due.toISOString() : null,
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
