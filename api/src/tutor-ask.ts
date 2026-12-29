import { z } from "zod";

const MAX_HISTORY_CHARACTERS = 12_000;

type Turn = { role: "learner" | "tutor"; text: string };

/** The newest turns that fit, opening on the learner. A tab opened before this
 *  limit existed sends more, and must keep working. */
function recent(turns: Turn[]): Turn[] {
  let size = 0;
  let start = turns.length;
  while (start > 0 && size + turns[start - 1]!.text.length <= MAX_HISTORY_CHARACTERS) {
    start -= 1;
    size += turns[start]!.text.length;
  }
  const kept = turns.slice(start);
  const first = kept.findIndex((turn) => turn.role === "learner");
  return first === -1 ? [] : kept.slice(first);
}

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
    .transform(recent),
});
