import { zValidator } from "@hono/zod-validator";
import { and, asc, desc, eq, ilike, isNotNull, isNull, or } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { newCardAllowance } from "../daily-limit";
import { card, cardSchedule, sourceKind } from "../db/schema";
import { deckIdOfCard, deckTitleOf } from "../deck";
import { rubyFor, rubySchema } from "../ruby";
import { requireUser, type UserEnv } from "../session";
import { cardState, newSchedule, previewSchedule } from "../srs";
import { studyDayQuery, studyDayStart, timeZoneOr } from "../study-day";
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
  // Optional, so an extension from before these fields can still mine.
  pitchAccent: z.int().min(0).max(100).nullable().default(null),
  sentenceRuby: rubySchema.nullable().default(null),
  translation: z.string().trim().max(1000).default(""),
  source: z.object({
    kind: z.enum(sourceKind.enumValues),
    title: z.string().trim().max(500),
    url: z.url().max(2000),
    position: z.string().max(100).nullable().default(null),
  }),
});

const editSchema = mineSchema
  .pick({ reading: true, gloss: true, sentence: true })
  .extend({ translation: z.string().trim().max(1000), notes: z.string().trim().max(2000), flag: z.int().min(0).max(7) })
  .partial()
  .refine((edit) => Object.values(edit).some((value) => value !== undefined), "nothing to change");

const listQuery = z.object({
  itemId: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  deck: z.string().max(64).optional(),
  flag: z.coerce.number().int().min(0).max(7).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).default(0),
});

const SEARCHED = [card.word, card.reading, card.gloss, card.sentence, card.translation, card.notes];

/** `%`, `_` and `\\` are wildcards to ILIKE; a learner typing them means the characters. */
const matching = (text: string) => {
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  return or(...SEARCHED.map((column) => ilike(column, pattern)));
};

/** Pitch and furigana describe the old text, so an edit to that text drops them. */
const outdatedBy = (edit: z.infer<typeof editSchema>) => ({
  ...(edit.reading !== undefined && { pitchAccent: null }),
  ...(edit.sentence !== undefined && { sentenceRuby: null }),
});

const cardParam = z.object({ id: z.string().min(1) });

type CardRow = typeof card.$inferSelect;
export type CardFlag = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const toCardView = (row: CardRow) => ({
  id: row.id,
  itemId: row.itemId,
  word: row.word,
  reading: row.reading,
  gloss: row.gloss,
  sentence: row.sentence,
  pitchAccent: row.pitchAccent,
  sentenceRuby: row.sentenceRuby,
  translation: row.translation,
  notes: row.notes,
  source: {
    kind: row.sourceKind,
    title: row.sourceTitle,
    url: row.sourceUrl,
    position: row.sourcePosition,
  },
  flag: row.flag as CardFlag,
  createdAt: row.createdAt.toISOString(),
});

export const cardRoutes = ({ auth, db, now }: RouteDeps) => {
  const ownedBy = (userId: string) => and(eq(card.userId, userId), isNull(card.deletedAt));

  const scheduled = () =>
    db.select({ card, schedule: cardSchedule }).from(card).innerJoin(cardSchedule, eq(cardSchedule.cardId, card.id));

  const deckInfo = (id: string, cards: CardRow[]) => {
    const latest = cards.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
    return { id, title: deckTitleOf({ title: latest.sourceTitle, url: latest.sourceUrl }), kind: latest.sourceKind };
  };

  async function dueCards(userId: string, deckId: string | undefined, at: Date, since: Date) {
    const all = await scheduled().where(ownedBy(userId)).orderBy(asc(cardSchedule.due));
    const withDeck = all.map((r) => ({
      ...r,
      deckId: deckIdOfCard({ kind: r.card.sourceKind, url: r.card.sourceUrl }),
    }));
    const scope = deckId ? withDeck.filter((r) => r.deckId === deckId) : withDeck;
    if (deckId && scope.length === 0) return null;

    const allowance = await newCardAllowance(db, userId, since);
    const newLeft = new Map<string, number>();
    const takesNew = (deck: string) => {
      const left = newLeft.get(deck) ?? allowance(deck);
      newLeft.set(deck, left - 1);
      return left > 0;
    };
    const rows = scope
      .filter((r) => r.schedule.due <= at)
      .filter((r) => cardState(r.schedule) !== "new" || takesNew(r.deckId))
      .slice(0, DUE_LIMIT);

    return {
      rows,
      next: scope.find((r) => r.schedule.due > at)?.schedule.due ?? null,
      deck: deckId ? deckInfo(deckId, scope.map((r) => r.card)) : null,
    };
  }

  return new Hono<UserEnv>()
    .use(requireUser(auth))
    // Without `limit` every card comes back: the reader marks the words already in the deck from it.
    .get("/", zValidator("query", listQuery), async (c) => {
      const { itemId, q, deck, flag, limit, offset } = c.req.valid("query");
      const rows = await scheduled()
        .where(
          and(
            ownedBy(c.var.userId),
            itemId ? eq(card.itemId, itemId) : undefined,
            q ? matching(q) : undefined,
            flag === undefined ? undefined : eq(card.flag, flag),
          ),
        )
        .orderBy(desc(card.createdAt), asc(card.id));
      const found = rows
        .map((r) => ({ ...r, deckId: deckIdOfCard({ kind: r.card.sourceKind, url: r.card.sourceUrl }) }))
        .filter((r) => !deck || r.deckId === deck);
      const page = found.slice(offset, limit === undefined ? undefined : offset + limit);
      return c.json(
        {
          cards: page.map((r) => ({
            ...toCardView(r.card),
            deckId: r.deckId,
            due: r.schedule.due.toISOString(),
            state: cardState(r.schedule),
          })),
          total: found.length,
        },
        200,
      );
    })
    .get("/due", zValidator("query", studyDayQuery.extend({ deck: z.string().max(64).optional() })), async (c) => {
      const at = now();
      const { deck, tz } = c.req.valid("query");
      const due = await dueCards(c.var.userId, deck, at, studyDayStart(at, timeZoneOr(tz)));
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
      const mined = await db.transaction(async (tx) => {
        const fields = {
          itemAmbiguous: body.ambiguous,
          word: body.word,
          reading: body.reading,
          gloss: body.gloss,
          sentence: body.sentence,
          pitchAccent: body.pitchAccent,
          sentenceRuby: rubyFor(body.sentence, body.sentenceRuby),
          translation: body.translation,
          sourceKind: body.source.kind,
          sourceTitle: body.source.title,
          sourceUrl: body.source.url,
          sourcePosition: body.source.position,
        };
        const [row] = await tx
          .insert(card)
          .values({ id: crypto.randomUUID(), userId, itemId: body.itemId, ...fields, createdAt: at, updatedAt: at })
          .onConflictDoNothing({ target: [card.userId, card.itemId] })
          .returning();
        if (row) {
          await tx.insert(cardSchedule).values(await newSchedule(row.id, at));
          return { row, status: 201 as const };
        }
        const [revived] = await tx
          .update(card)
          .set({ ...fields, notes: "", flag: 0, deletedAt: null, updatedAt: at })
          .where(and(eq(card.userId, userId), eq(card.itemId, body.itemId), isNotNull(card.deletedAt)))
          .returning();
        if (revived) {
          await tx.update(cardSchedule).set(await newSchedule(revived.id, at)).where(eq(cardSchedule.cardId, revived.id));
          return { row: revived, status: 201 as const };
        }
        const [existing] = await tx
          .select()
          .from(card)
          .where(and(eq(card.userId, userId), eq(card.itemId, body.itemId)));
        return { row: existing!, status: 200 as const };
      });
      return c.json({ card: toCardView(mined.row) }, mined.status);
    })
    .patch("/:id", zValidator("param", cardParam), zValidator("json", editSchema), async (c) => {
      const edit = c.req.valid("json");
      const [row] = await db
        .update(card)
        .set({ ...edit, ...outdatedBy(edit), updatedAt: now() })
        .where(and(eq(card.id, c.req.valid("param").id), ownedBy(c.var.userId)))
        .returning();
      if (!row) return c.json({ error: "card not found" }, 404);
      return c.json({ card: toCardView(row) }, 200);
    })
    .delete("/:id", zValidator("param", cardParam), async (c) => {
      const at = now();
      const [row] = await db
        .update(card)
        .set({ deletedAt: at, updatedAt: at })
        .where(and(eq(card.id, c.req.valid("param").id), ownedBy(c.var.userId)))
        .returning({ id: card.id });
      if (!row) return c.json({ error: "card not found" }, 404);
      return c.body(null, 204);
    });
};
