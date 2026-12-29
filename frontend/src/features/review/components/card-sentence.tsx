import { rubyRuns } from "../model/ruby-line";
import type { ReviewCard } from "../types";

type CardSentenceProps = {
  card: Pick<ReviewCard, "word" | "sentence" | "sentenceRuby">;
  /** Furigana gives the reading away, so it waits for the answer. */
  revealed: boolean;
};

export function CardSentence({ card, revealed }: CardSentenceProps) {
  const runs = rubyRuns(card.sentenceRuby ?? [{ base: card.sentence }], card.word);

  return (
    <p
      lang="ja"
      data-furi={revealed ? "always" : "off"}
      className="max-w-[24em] font-jp text-[20px] leading-[2.1] whitespace-pre-line text-ink sm:text-[23px]"
    >
      {runs.map(({ marked, segments }, i) => {
        const text = segments.map(({ base, reading }, j) =>
          reading ? (
            <ruby key={j}>
              {base}
              <rt>{reading}</rt>
            </ruby>
          ) : (
            base
          ),
        );
        return marked ? (
          <mark
            key={i}
            className="rounded-[3px] bg-tint px-0.5 text-ink underline decoration-accent decoration-[3px] underline-offset-[0.32em]"
          >
            {text}
          </mark>
        ) : (
          <span key={i}>{text}</span>
        );
      })}
    </p>
  );
}
