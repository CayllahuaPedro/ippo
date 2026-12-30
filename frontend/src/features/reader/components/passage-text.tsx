"use client";

import { cn } from "@/lib/cn";
import { useSelectingClick } from "../hooks/use-selecting-click";
import { placedTokens, type TextRange, tokenText } from "../model/text-selection";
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
  /** Text marked as selected, on top of any selected word. */
  selection?: TextRange | null;
  onSelect: (pick: TokenPick) => void;
  labels?: Partial<PassageTextLabels>;
};

type Marked = { start: number; end: number };

export function PassageText({
  paragraphs,
  mode,
  selectedTokenId,
  selection = null,
  onSelect,
  labels,
}: PassageTextProps) {
  const text = { ...passageTextLabels, ...labels };
  const press = useSelectingClick();

  return (
    <div
      lang="ja"
      onPointerDown={press.onPointerDown}
      className={cn("flex flex-col gap-[1.1em] font-reader", modeClass[mode])}
    >
      {paragraphs.map((paragraph) => (
        <p
          key={paragraph.id}
          data-paragraph={paragraph.id}
          data-pending={paragraph.pending ? "" : undefined}
          className="m-0"
        >
          {paragraph.plain ? (
            <PlainText
              text={paragraph.tokens.map(tokenText).join("")}
              marked={selection?.paragraph === paragraph.id ? selection : null}
            />
          ) : (
            placedTokens(paragraph).map(({ token, start, end }) => {
              const key = `${paragraph.id}-${token.id}`;
              const inside =
                selection?.paragraph === paragraph.id && start < selection.end && end > selection.start;
              return (
                <TokenSpan
                  key={key}
                  tokenKey={key}
                  token={token}
                  selected={inside || key === selectedTokenId}
                  onSelect={onSelect}
                  endsSelection={press.selected}
                  lookUp={text.lookUp}
                />
              );
            })
          )}
        </p>
      ))}
    </div>
  );
}

function PlainText({ text, marked }: { text: string; marked: Marked | null }) {
  if (!marked) return <span>{text}</span>;
  return (
    <>
      <span>{text.slice(0, marked.start)}</span>
      <span data-state="selected" className={wordMark.selected}>
        {text.slice(marked.start, marked.end)}
      </span>
      <span>{text.slice(marked.end)}</span>
    </>
  );
}

function TokenSpan({
  tokenKey,
  token,
  selected,
  onSelect,
  endsSelection,
  lookUp,
}: {
  tokenKey: string;
  token: Token;
  selected: boolean;
  onSelect: (pick: TokenPick) => void;
  endsSelection: () => boolean;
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
    return (
      <span data-state={selected ? "selected" : undefined} className={selected ? wordMark.selected : undefined}>
        {body}
      </span>
    );
  }

  const state: WordState = selected ? "selected" : token.name ? "known" : (token.state ?? "known");

  // The button sits beside the text, not around it: Chrome drops a drag that starts
  // on the first letter of anything focusable.
  return (
    <span
      data-word=""
      data-state={state}
      onClick={(event) => {
        const fromKeyboard = event.detail === 0;
        if (event.detail > 1 || (!fromKeyboard && endsSelection())) return;
        onSelect({ key: tokenKey, token, rect: event.currentTarget.getBoundingClientRect() });
      }}
      className={cn(
        "relative cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        !selected && "rounded-[3px] hover:bg-tint",
        wordMark[state],
      )}
    >
      <button type="button" aria-pressed={selected} aria-label={lookUp(tokenText(token))} className="sr-only" />
      {body}
    </span>
  );
}
