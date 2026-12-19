"use client";

import { cn } from "@/lib/cn";
import type { Paragraph, ReaderMode, Token, WordState } from "../types";
import { wordMark } from "./word-marks";

/* The reading column holds about 36 full-width characters. Dense mode gives up
   its second column below the desktop breakpoint — a phone cannot carry two.
   --reader-scale is the learner's text size; leading is unitless, so the room
   left for furigana grows with the text. */
const modeClass: Record<ReaderMode, string> = {
  learn:
    "max-w-[36em] text-[length:calc(20px*var(--reader-scale,1))] leading-[2.3] sm:text-[length:calc(23px*var(--reader-scale,1))]",
  book: "max-w-[36em] text-[length:calc(19px*var(--reader-scale,1))] leading-[2.2] sm:text-justify sm:text-[length:calc(23px*var(--reader-scale,1))]",
  dense:
    "text-[length:calc(17px*var(--reader-scale,1))] leading-[2] sm:text-[length:calc(19px*var(--reader-scale,1))] lg:columns-2 lg:gap-12 lg:[column-rule:1px_solid_var(--color-hairline)]",
};

export type TokenPick = {
  key: string;
  token: Token;
  /** Viewport rect of the clicked word, so the popup can anchor to it. */
  rect: DOMRect;
};

export type PassageTextLabels = {
  lookUp: (word: string) => string;
};

export const passageTextLabels: PassageTextLabels = {
  lookUp: (word) => `Look up ${word}`,
};

type PassageTextProps = {
  paragraphs: Paragraph[];
  mode: ReaderMode;
  selectedTokenId: string | null;
  onSelect: (pick: TokenPick) => void;
  labels?: Partial<PassageTextLabels>;
};

export function PassageText({
  paragraphs,
  mode,
  selectedTokenId,
  onSelect,
  labels,
}: PassageTextProps) {
  const text = { ...passageTextLabels, ...labels };

  return (
    <div lang="ja" className={cn("flex flex-col gap-[1.1em] font-reader", modeClass[mode])}>
      {paragraphs.map((paragraph) => (
        <p
          key={paragraph.id}
          data-paragraph={paragraph.id}
          data-pending={paragraph.pending ? "" : undefined}
          className="m-0"
        >
          {paragraph.tokens.map((token) => {
            const key = `${paragraph.id}-${token.id}`;
            return (
              <TokenSpan
                key={key}
                tokenKey={key}
                token={token}
                selected={key === selectedTokenId}
                onSelect={onSelect}
                lookUp={text.lookUp}
              />
            );
          })}
        </p>
      ))}
    </div>
  );
}

function TokenSpan({
  tokenKey,
  token,
  selected,
  onSelect,
  lookUp,
}: {
  tokenKey: string;
  token: Token;
  selected: boolean;
  onSelect: (pick: TokenPick) => void;
  lookUp: PassageTextLabels["lookUp"];
}) {
  const body = token.segments.map((segment, index) =>
    segment.reading ? (
      <ruby key={index}>
        {segment.base}
        <rt>{segment.reading}</rt>
      </ruby>
    ) : (
      <span key={index}>{segment.base}</span>
    ),
  );

  if (!token.entryId && !token.name) {
    return <>{body}</>;
  }

  const state: WordState = selected ? "selected" : token.name ? "known" : (token.state ?? "known");
  const plain = token.segments.map((segment) => segment.base).join("");

  return (
    <button
      type="button"
      onClick={(event) =>
        onSelect({
          key: tokenKey,
          token,
          rect: event.currentTarget.getBoundingClientRect(),
        })
      }
      aria-pressed={selected}
      data-state={state}
      aria-label={lookUp(plain)}
      className={cn(
        "cursor-pointer rounded-[3px] transition-colors hover:bg-tint",
        wordMark[state],
      )}
    >
      {body}
    </button>
  );
}
