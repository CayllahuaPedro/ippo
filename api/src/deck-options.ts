import { eq } from "drizzle-orm";
import { z } from "zod";
import { deckOptions } from "./db/schema";
import type { AppDatabase } from "./routes/deps";

export const MAX_NEW_PER_DAY = 50;

export const deckOptionsSchema = z.object({
  newPerDay: z.int().min(0).max(MAX_NEW_PER_DAY),
  showTimer: z.boolean(),
});

export type DeckOptions = z.infer<typeof deckOptionsSchema>;

export const DEFAULT_DECK_OPTIONS: DeckOptions = { newPerDay: 20, showTimer: false };

export async function deckOptionsOf(db: AppDatabase, userId: string): Promise<(deckId: string) => DeckOptions> {
  const rows = await db
    .select({ deckId: deckOptions.deckId, newPerDay: deckOptions.newPerDay, showTimer: deckOptions.showTimer })
    .from(deckOptions)
    .where(eq(deckOptions.userId, userId));
  const saved = new Map(rows.map(({ deckId, ...options }) => [deckId, options]));
  return (deckId) => saved.get(deckId) ?? DEFAULT_DECK_OPTIONS;
}
