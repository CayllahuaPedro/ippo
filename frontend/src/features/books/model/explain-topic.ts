import type { ResolvedSelection } from "@/features/reader";
import type { ExplainTopic } from "@/features/tutor";
import { paragraphIndexOf } from "./paragraphs";
import { sentenceAt } from "./sentence";

type Explained = {
  book: { id: string; title: string };
  selected: ResolvedSelection;
  tapped: boolean;
  /** The dictionary form of a tapped word, once its entry is known. */
  lemma: string | undefined;
  texts: string[];
};

export function explainTopic({ book, selected, tapped, lemma, texts }: Explained): ExplainTopic {
  const about = { bookId: book.id, bookTitle: book.title };
  if (!tapped) return { ...about, sentence: selected.text };

  const { paragraph, start } = selected.range;
  const text = texts[paragraphIndexOf(`${paragraph}-`) ?? 0] ?? "";
  return {
    ...about,
    sentence: sentenceAt(text, start, selected.text.length),
    focusWord: lemma ?? selected.text,
  };
}
