import { z } from "zod";

const MAX_HISTORY_CHARACTERS = 12_000;

const quoted = (max: number) => z.string().max(max).nullable().default(null);

export const tutorAsk = z.object({
  question: z.string().trim().min(1).max(500),
  sentence: quoted(1_000),
  focus_word: quoted(100),
  book_title: quoted(200),
  level: z.enum(["N5", "N4", "N3", "N2", "N1"]),
  known_words: z.int().min(0).max(100_000),
  explain_in: z.enum(["es", "en"]),
  // Every question pays again for its history, so its total size is what costs.
  history: z
    .array(z.object({ role: z.enum(["learner", "tutor"]), text: z.string().min(1) }))
    .max(20)
    .refine((turns) => turns.reduce((sum, turn) => sum + turn.text.length, 0) <= MAX_HISTORY_CHARACTERS),
});
