import type { CardEdit, ReviewCard } from "../types";

type Described = Pick<ReviewCard, "pitchAccent" | "sentenceRuby">;

/** The card as the API keeps it after an edit: pitch and furigana go with the text they described. */
export const applyEdit = <Card extends Described>(card: Card, edit: CardEdit): Card => ({
  ...card,
  ...edit,
  ...(edit.reading !== undefined && { pitchAccent: null }),
  ...(edit.sentence !== undefined && { sentenceRuby: null }),
});
