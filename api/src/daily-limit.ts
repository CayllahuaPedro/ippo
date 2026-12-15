import { eq, gte, min } from "drizzle-orm";
import { card, reviewLog } from "./db/schema";
import { deckIdOfCard } from "./deck";
import { deckOptionsOf } from "./deck-options";
import type { AppDatabase } from "./routes/deps";

async function introducedSince(db: AppDatabase, userId: string, since: Date) {
  const firstReviews = await db
    .select({ kind: card.sourceKind, url: card.sourceUrl })
    .from(reviewLog)
    .innerJoin(card, eq(card.id, reviewLog.cardId))
    .where(eq(reviewLog.userId, userId))
    .groupBy(card.id, card.sourceKind, card.sourceUrl)
    .having(gte(min(reviewLog.reviewedAt), since));
  const perDeck = new Map<string, number>();
  for (const source of firstReviews) {
    const deckId = deckIdOfCard(source);
    perDeck.set(deckId, (perDeck.get(deckId) ?? 0) + 1);
  }
  return perDeck;
}

export async function newCardAllowance(
  db: AppDatabase,
  userId: string,
  since: Date,
): Promise<(deckId: string) => number> {
  const [optionsOf, introduced] = await Promise.all([
    deckOptionsOf(db, userId),
    introducedSince(db, userId, since),
  ]);
  return (deckId) => Math.max(0, optionsOf(deckId).newPerDay - (introduced.get(deckId) ?? 0));
}
