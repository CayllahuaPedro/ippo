import { IconSpeaker } from "@/components/ui/icons";
import { splitAround } from "../model/highlight";
import { sourceHref, sourceLabel } from "../model/source";
import type { ReviewCard as Card } from "../types";
import { FlagMarker } from "./flag-marker";

type ReviewCardProps = {
  card: Card;
  revealed: boolean;
  progress: number;
  progressText: string;
  aside?: React.ReactNode;
  /** Says the word again; absent when nothing on this device speaks Japanese. */
  onPlay?: (() => void) | null;
};

export function ReviewCard({ card, revealed, progress, progressText, aside, onPlay }: ReviewCardProps) {
  const { before, match, after } = splitAround(card.sentence, card.word);

  return (
    <article className="relative flex flex-col overflow-hidden rounded-[var(--radius-panel)] border border-hairline bg-ground">
      <div
        role="progressbar"
        aria-label="Session progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={progressText}
        className="h-[2px] bg-track"
      >
        <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
      </div>

      <div className="absolute top-5 left-4 sm:left-5">
        <FlagMarker flag={card.flag} />
      </div>
      {aside ? <div className="absolute top-2 right-2 sm:right-3">{aside}</div> : null}

      <div className="flex flex-col items-center gap-7 px-5 pt-12 pb-10 text-center sm:px-10 sm:pt-16 sm:pb-12">
        <h2 lang="ja" className="font-jp text-[56px] leading-[1.1] font-medium tracking-[0.01em] sm:text-[72px]">
          {card.word}
        </h2>
        {card.sentence ? (
          <p lang="ja" className="max-w-[24em] font-jp text-[20px] leading-[1.9] text-ink sm:text-[23px]">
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
        <div className="grid animate-[answer-open_220ms_ease-out]">
          <div className="min-h-0 overflow-hidden">
            <hr className="mx-5 my-0 border-0 border-t border-hairline sm:mx-10" />
            <div className="flex flex-col items-center gap-3 px-5 pt-8 pb-10 text-center sm:px-10 sm:pb-12">
              <div className="flex items-center gap-2">
                {/* Balances the button, so the reading stays centred under the word. */}
                {onPlay ? <span aria-hidden className="size-9" /> : null}
                <p lang="ja" className="font-jp text-[24px] leading-[1.3] text-muted sm:text-[28px]">
                  {card.reading}
                </p>
                {onPlay ? (
                  <button
                    type="button"
                    onClick={onPlay}
                    aria-label="Play the word"
                    aria-keyshortcuts="R"
                    title="Play · R"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink"
                  >
                    <IconSpeaker className="size-5" />
                  </button>
                ) : null}
              </div>
              <p className="max-w-[36ch] text-[19px] leading-[1.5] text-ink sm:text-[21px]">{card.gloss}</p>
              <a
                href={sourceHref(card.source)}
                target="_blank"
                rel="noreferrer"
                className="mt-4 flex max-w-full flex-wrap items-baseline justify-center gap-x-2 text-[14px] text-muted no-underline transition-colors hover:text-accent"
              >
                <span className="truncate text-ink underline decoration-hairline decoration-1 underline-offset-4">
                  {card.source.title || card.source.url}
                </span>
                <span className="tabular-nums">{sourceLabel(card.source)}</span>
                <span aria-hidden>↗</span>
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}
