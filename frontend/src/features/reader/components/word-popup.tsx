"use client";

import { useEffect, useId, useRef } from "react";
import { IconChat, IconCheck, IconClose, IconPlus } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { pitchContour } from "../model/pitch";
import { POPUP_WIDTH } from "../model/popup-position";
import type { DictionaryEntry, WordState } from "../types";
import { wordMark } from "./word-marks";

export type WordEntryLabels = {
  derivation: string;
  senses: string;
  parts: string;
  frequencyRank: string;
  addToSrs: string;
  addToSrsHint: string;
  inSrs: string;
  askTutor: string;
  states: Record<WordState, string>;
  properName: string;
  nameKinds: Record<string, string>;
};

export const wordEntryLabels: WordEntryLabels = {
  derivation: "From the form in the text to the dictionary form",
  senses: "Meanings",
  parts: "Parts",
  frequencyRank: "frequency rank",
  addToSrs: "Add to SRS",
  addToSrsHint: "Saves this word with the sentence you are reading",
  inSrs: "In your SRS",
  askTutor: "Ask the tutor",
  states: { unknown: "unknown", known: "known", learning: "learning", selected: "selected" },
  properName: "Proper name",
  nameKinds: {
    surname: "surname",
    given: "given name",
    fem: "female name",
    masc: "male name",
    person: "person",
    place: "place",
    station: "station",
    company: "company",
    organization: "organization",
    product: "product",
    work: "work",
    fict: "fiction",
    group: "group",
    char: "character",
    creat: "creature",
    dei: "deity",
    myth: "mythology",
    ship: "ship",
  },
};

type WordEntryProps = {
  entry: DictionaryEntry;
  onAddToSrs?: (entry: DictionaryEntry) => void;
  onAskTutor?: (entry: DictionaryEntry) => void;
  added?: boolean;
  /** Replaces the default SRS and tutor buttons. */
  actions?: React.ReactNode;
  labels?: Partial<WordEntryLabels>;
};

const actionButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] border px-5 py-2.5 text-[15px] whitespace-nowrap transition-colors";

/** The dictionary entry itself. It is placed by a popup beside the word on a
 *  desktop and by a sheet on a phone, but reads the same in both. */
export function WordEntry({
  entry,
  onAddToSrs,
  onAskTutor,
  added = false,
  actions,
  labels,
}: WordEntryProps) {
  const text = { ...wordEntryLabels, ...labels };
  const hintId = useId();

  return (
    <>
      <div className="flex flex-col gap-3 pr-8">
        <div className="flex flex-col gap-2">
          <h2 lang="ja" className="font-jp text-[34px] leading-[1.15] font-medium">
            {entry.lemma}
          </h2>
          <PitchReading kana={entry.kana} accent={entry.accent} className="self-start text-[17px] text-ink" />
        </div>
        <p className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px] text-muted">
          {entry.pitchLabel === null ? null : <span>{entry.pitchLabel}</span>}
          {entry.name ? (
            <span className="text-ink">
              {[text.properName, ...entry.name.kinds.flatMap((kind) => text.nameKinds[kind] ?? [])].join(" · ")}
            </span>
          ) : (
            <span className="text-ink">
              <span className={wordMark[entry.state]}>{text.states[entry.state]}</span>
            </span>
          )}
          {entry.frequencyRank === null ? null : (
            <span className="tabular-nums">
              {text.frequencyRank} {entry.frequencyRank.toLocaleString()}
            </span>
          )}
        </p>
        {entry.derivation.length > 1 ? (
          <ol
            lang="ja"
            aria-label={text.derivation}
            className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 font-jp text-[15px] text-muted"
          >
            {entry.derivation.map((step, index) => {
              const isLemma = index === entry.derivation.length - 1;
              return (
                <li key={step} className="flex items-center gap-2">
                  <span className={cn(isLemma && "text-ink")}>{step}</span>
                  {isLemma ? null : <span aria-hidden>→</span>}
                </li>
              );
            })}
          </ol>
        ) : null}
      </div>

      <ol
        aria-label={text.senses}
        className={cn(
          "m-0 space-y-1 text-[16px] leading-[1.45]",
          entry.glosses.length > 1 ? "list-decimal pl-5 marker:text-[14px] marker:text-muted" : "list-none p-0",
        )}
      >
        {entry.glosses.map((gloss, index) => (
          <li key={index} className="pl-1">
            {gloss}
          </li>
        ))}
      </ol>

      {entry.parts ? (
        <ul aria-label={text.parts} className="m-0 flex list-none flex-col gap-2 border-t border-hairline p-0 pt-4">
          {entry.parts.map((part) => (
            <li key={part.id} className="flex min-w-0 items-baseline gap-2.5 text-[15px]">
              <span lang="ja" className="font-jp text-[16px] text-ink">
                {part.lemma}
              </span>
              <PitchReading kana={part.kana} accent={part.accent ?? null} className="text-[14px] text-muted" />
              {part.pitchLabel ? (
                <span className="sr-only">{part.pitchLabel}</span>
              ) : null}
              <span className="min-w-0 truncate text-muted">{part.gloss}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {entry.kanji ? (
        <div className="flex items-center gap-4 border-t border-hairline pt-4">
          <span lang="ja" className="flex-none font-jp text-[40px] leading-none">
            {entry.kanji.character}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
              {entry.kanji.components.map((component, index) => (
                <span key={component.glyph} className="flex items-center gap-2">
                  {index > 0 ? (
                    <span aria-hidden className="text-muted">
                      +
                    </span>
                  ) : null}
                  <span>
                    <span lang="ja" className="font-jp">
                      {component.glyph}
                    </span>{" "}
                    <span className="text-muted">{component.meaning}</span>
                  </span>
                </span>
              ))}
            </p>
            <p lang="ja" className="font-jp text-[14px] text-muted">
              {entry.kanji.readings}
            </p>
          </div>
        </div>
      ) : null}

      <div className="border-t border-hairline pt-4">
        {actions ?? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onAddToSrs?.(entry)}
              disabled={added}
              aria-describedby={hintId}
              title={text.addToSrsHint}
              className={cn(
                actionButton,
                "flex-1 border-accent bg-accent text-on-accent hover:bg-accent-hover disabled:cursor-default disabled:border-hairline disabled:bg-wash disabled:text-muted",
              )}
            >
              {added ? <IconCheck className="h-[18px] w-[18px]" /> : <IconPlus className="h-[18px] w-[18px]" />}
              {added ? text.inSrs : text.addToSrs}
            </button>
            <span id={hintId} className="sr-only">
              {text.addToSrsHint}
            </span>
            <button
              type="button"
              onClick={() => onAskTutor?.(entry)}
              className={cn(actionButton, "border-accent bg-ground text-accent hover:bg-tint")}
            >
              <IconChat className="h-[18px] w-[18px]" />
              {text.askTutor}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

type WordPopupProps = WordEntryProps & {
  /** Offset within the reading pane, already clamped by the caller. */
  position: { left: number; top: number };
  onClose: () => void;
};

export function WordPopup({ position, onClose, ...entryProps }: WordPopupProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    ref.current?.focus();
  }, [entryProps.entry.id]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${entryProps.entry.lemma} — dictionary entry`}
      tabIndex={-1}
      style={{ left: position.left, top: position.top, width: POPUP_WIDTH }}
      className="absolute z-20 hidden flex-col gap-4 rounded-[var(--radius-panel)] border border-hairline bg-ground p-[22px] text-ink shadow-[var(--shadow-float)] focus:outline-none lg:flex"
    >
      <WordEntry {...entryProps} />

      <button
        type="button"
        onClick={onClose}
        aria-label="Close dictionary entry"
        className="absolute top-3 right-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink"
      >
        <IconClose className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

/** Draws the pitch contour per mora: an overline over the high stretch and a tick where it drops. */
function PitchReading({
  kana,
  accent,
  className,
}: {
  kana: string;
  accent: number | null;
  className?: string;
}) {
  if (accent === null) {
    return (
      <span lang="ja" className={cn("font-jp", className)}>
        {kana}
      </span>
    );
  }

  return (
    <span lang="ja" className={cn("inline-flex font-jp", className)}>
      {pitchContour(kana, accent).map(({ mora, high, drop }, index) => (
        <span
          key={index}
          data-mora={drop ? "drop" : high ? "high" : "low"}
          className={cn(
            "relative border-t-[1.5px] pt-[2px]",
            high ? "border-current" : "border-transparent",
            drop && "after:absolute after:-top-[1.5px] after:right-0 after:h-[0.55em] after:w-[1.5px] after:bg-current after:content-['']",
          )}
        >
          {mora}
        </span>
      ))}
    </span>
  );
}
