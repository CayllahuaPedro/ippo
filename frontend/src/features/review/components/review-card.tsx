import { splitAround } from "../model/highlight";
import { sourceHref, sourceLabel } from "../model/source";
import type { ReviewCard as Card } from "../types";

type ReviewCardProps = {
  card: Card;
  revealed: boolean;
};

export function ReviewCard({ card, revealed }: ReviewCardProps) {
  const { before, match, after } = splitAround(card.sentence, card.word);

  return (
    <article className="flex flex-col rounded-[var(--radius-panel)] border border-hairline bg-ground">
      <div className="flex flex-col items-center gap-8 px-5 pt-12 pb-10 text-center sm:px-10 sm:pt-16 sm:pb-12">
        <h2 lang="ja" className="font-jp text-[48px] leading-[1.1] font-medium tracking-[0.01em] sm:text-[64px]">
          {card.word}
        </h2>
        {card.sentence ? (
          <p lang="ja" className="max-w-[28em] font-jp text-[20px] leading-[1.9] text-ink sm:text-[23px]">
            {before}
            {match ? (
              <mark className="rounded-[3px] bg-tint px-0.5 text-ink underline decoration-accent decoration-[3px] underline-offset-[0.32em]">
                {match}
              </mark>
            ) : null}
            {after}
          </p>
        ) : null}
      </div>

      {revealed ? (
        <div className="flex flex-col gap-4 border-t border-hairline px-5 py-8 sm:px-10">
          <p lang="ja" className="font-jp text-[22px] leading-[1.3] text-muted">
            {card.reading}
          </p>
          <p className="text-[18px] leading-[1.5] text-ink">{card.gloss}</p>
          <a
            href={sourceHref(card.source)}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex flex-wrap items-baseline gap-x-2 self-start text-[15px] text-muted no-underline transition-colors hover:text-accent"
          >
            <span className="text-ink underline decoration-hairline decoration-1 underline-offset-4">
              {card.source.title || card.source.url}
            </span>
            <span className="tabular-nums">{sourceLabel(card.source)}</span>
            <span aria-hidden>↗</span>
          </a>
        </div>
      ) : null}
    </article>
  );
}
