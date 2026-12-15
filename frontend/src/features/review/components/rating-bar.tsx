import { cn } from "@/lib/cn";
import { intervalLabel } from "../model/interval-label";
import type { Intervals, Rating } from "../types";

const RATINGS: { rating: Rating; label: string }[] = [
  { rating: 1, label: "Again" },
  { rating: 2, label: "Hard" },
  { rating: 3, label: "Good" },
  { rating: 4, label: "Easy" },
];

type RatingBarProps = {
  intervals: Intervals;
  now: Date;
  onRate: (rating: Rating) => void;
  disabled: boolean;
};

export function RatingBar({ intervals, now, onRate, disabled }: RatingBarProps) {
  return (
    <div role="group" aria-label="How well did you remember it?" className="grid grid-cols-4 gap-2 sm:gap-3">
      {RATINGS.map(({ rating, label }) => (
        <button
          key={rating}
          type="button"
          onClick={() => onRate(rating)}
          disabled={disabled}
          aria-keyshortcuts={String(rating)}
          className={cn(
            "flex min-h-[64px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[var(--radius-control)] border px-2 py-2 text-center transition-colors disabled:cursor-default",
            rating === 3
              ? "border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover disabled:opacity-60"
              : "bg-ground text-ink hover:border-accent hover:bg-tint disabled:bg-wash disabled:text-muted",
            rating === 1 ? "border-ink" : rating !== 3 && "border-hairline",
          )}
        >
          <span
            className={cn(
              "text-[13px] leading-none tabular-nums sm:text-[14px]",
              rating === 3 ? "text-on-accent/80" : "text-muted",
            )}
          >
            {intervalLabel(intervals[String(rating) as keyof Intervals], now)}
          </span>
          <span className="flex items-baseline gap-2 text-[15px] leading-[1.4]">
            {label}
            <kbd
              aria-hidden
              className={cn(
                "hidden font-[inherit] text-[13px] tabular-nums sm:inline",
                rating === 3 ? "text-on-accent/70" : "text-faint",
              )}
            >
              {rating}
            </kbd>
          </span>
        </button>
      ))}
    </div>
  );
}
