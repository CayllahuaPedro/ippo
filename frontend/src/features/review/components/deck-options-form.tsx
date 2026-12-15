"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { MAX_NEW_PER_DAY, parseNewPerDay } from "../model/deck-options";
import type { DeckOptions } from "../types";
import { outline } from "./styles";

type DeckOptionsFormProps = {
  id: string;
  options: DeckOptions;
  onSave: (options: DeckOptions) => Promise<boolean>;
  onClose: () => void;
};

export function DeckOptionsForm({ id, options, onSave, onClose }: DeckOptionsFormProps) {
  const [perDay, setPerDay] = useState(String(options.newPerDay));
  const [showTimer, setShowTimer] = useState(options.showTimer);
  const [invalid, setInvalid] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const perDayId = useId();
  const perDayHint = useId();
  const timerHint = useId();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const newPerDay = parseNewPerDay(perDay);
    setInvalid(newPerDay === null);
    if (newPerDay === null) return;
    setSaving(true);
    const saved = await onSave({ newPerDay, showTimer });
    setSaving(false);
    setFailed(!saved);
    if (saved) onClose();
  }

  return (
    <form
      id={id}
      aria-label="Deck options"
      noValidate
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="flex flex-col gap-6 rounded-[var(--radius-panel)] border border-hairline bg-ground px-6 py-6 sm:px-8"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={perDayId} className="text-[15px] font-medium">
          New cards per day
        </label>
        <input
          id={perDayId}
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_NEW_PER_DAY}
          step={1}
          autoFocus
          value={perDay}
          onChange={(event) => setPerDay(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={perDayHint}
          className={cn(
            "w-24 rounded-[var(--radius-control)] border bg-ground px-3 py-2 text-[16px] text-ink tabular-nums",
            invalid ? "border-accent ring-1 ring-accent" : "border-hairline",
          )}
        />
        <p id={perDayHint} className="text-[14px] text-muted">
          {invalid
            ? `Enter a whole number from 0 to ${MAX_NEW_PER_DAY}.`
            : `Cards you have never studied, introduced each day. Up to ${MAX_NEW_PER_DAY}.`}
        </p>
      </div>

      <div className="flex items-start gap-3">
        <input
          id={`${perDayId}-timer`}
          type="checkbox"
          checked={showTimer}
          onChange={(event) => setShowTimer(event.target.checked)}
          aria-describedby={timerHint}
          className="mt-[3px] size-[18px] shrink-0 cursor-pointer accent-accent"
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={`${perDayId}-timer`} className="cursor-pointer text-[15px] font-medium">
            Show a timer
          </label>
          <p id={timerHint} className="text-[14px] text-muted">
            Counts the time spent on each card while you study.
          </p>
        </div>
      </div>

      {failed ? (
        <p
          role="alert"
          className="rounded-[var(--radius-control)] border border-hairline bg-wash px-4 py-3 text-[15px] text-ink"
        >
          Couldn&apos;t save the options. Check your connection and try again.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className={cn(outline, "disabled:cursor-default disabled:opacity-60")}>
          Save
        </button>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-[var(--radius-control)] px-4 py-2.5 text-[15px] text-muted transition-colors hover:text-accent"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
