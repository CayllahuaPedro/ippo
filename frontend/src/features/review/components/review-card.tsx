import { PitchReading, pitchName } from "@/features/reader";
import { isJapanese } from "../model/deck";
import { sourceHref, sourceLabel } from "../model/source";
import type { ReviewCard as Card } from "../types";
import { CardSentence } from "./card-sentence";
import { FlagMarker } from "./flag-marker";
import { PlayButton } from "./play-button";

type ReviewCardProps = {
  card: Card;
  revealed: boolean;
  progress: number;
  progressText: string;
  aside?: React.ReactNode;
  /** Say the word or its sentence; absent when nothing on this device speaks Japanese. */
  audio?: { word: () => void; sentence: () => void } | null;
};

export function ReviewCard({ card, revealed, progress, progressText, aside, audio }: ReviewCardProps) {
  const pitch = card.pitchAccent === null ? null : pitchName(card.reading, card.pitchAccent);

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
          <div className="flex flex-col items-center gap-2">
            <CardSentence card={card} revealed={revealed} />
            {revealed && audio ? <PlayButton label="Play the sentence" shortcut="S" onPlay={audio.sentence} /> : null}
          </div>
        ) : null}
      </div>

      {revealed ? (
        <div className="grid animate-[answer-open_220ms_ease-out]">
          <div className="min-h-0 overflow-hidden">
            <hr className="mx-5 my-0 border-0 border-t border-hairline sm:mx-10" />
            <div className="flex flex-col items-center gap-3 px-5 pt-8 pb-10 text-center sm:px-10 sm:pb-12">
              <div className="flex items-center gap-2">
                {/* Balances the button, so the reading stays centred under the word. */}
                {audio ? <span aria-hidden className="size-9" /> : null}
                <PitchReading
                  kana={card.reading}
                  accent={pitch ? card.pitchAccent : null}
                  className="text-[24px] leading-[1.3] text-muted sm:text-[28px]"
                />
                {audio ? <PlayButton label="Play the word" shortcut="R" onPlay={audio.word} /> : null}
              </div>
              {pitch ? <p className="text-[14px] text-muted">{pitch}</p> : null}
              <p className="max-w-[36ch] text-[19px] leading-[1.5] text-ink sm:text-[21px]">{card.gloss}</p>
              {card.translation ? (
                <p className="mt-2 max-w-[48ch] text-[16px] leading-[1.55] whitespace-pre-line text-muted">
                  {card.translation}
                </p>
              ) : null}
              {card.notes ? (
                <div className="mt-3 w-full max-w-[48ch] border-t border-hairline pt-4 text-left">
                  <p className="text-[14px] text-muted">Notes</p>
                  <p
                    lang={isJapanese(card.notes) ? "ja" : undefined}
                    className="text-[16px] leading-[1.55] wrap-anywhere whitespace-pre-line text-ink"
                  >
                    {card.notes}
                  </p>
                </div>
              ) : null}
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
