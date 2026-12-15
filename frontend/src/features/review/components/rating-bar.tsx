import { cn } from "@/lib/cn";
import type { Rating } from "../types";

const RATINGS: { rating: Rating; label: string }[] = [
  { rating: 1, label: "Again" },
  { rating: 2, label: "Hard" },
  { rating: 3, label: "Good" },
  { rating: 4, label: "Easy" },
];

type RatingBarProps = {
  onRate: (rating: Rating) => void;
  disabled: boolean;
};

export function RatingBar({ onRate, disabled }: RatingBarProps) {
  return (
    <div role="group" aria-label="How well did you remember it?" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {RATINGS.map(({ rating, label }) => (
        <button
          key={rating}
          type="button"
          onClick={() => onRate(rating)}
          disabled={disabled}
          aria-keyshortcuts={String(rating)}
          className={cn(
            "flex cursor-pointer items-center justify-between rounded-[var(--radius-control)] border px-4 py-2.5 text-[15px] transition-colors disabled:cursor-default disabled:border-hairline disabled:bg-wash disabled:text-muted",
            rating === 3
              ? "border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover"
              : "border-accent bg-ground text-accent hover:bg-tint",
          )}
        >
          {label}
          <kbd
            aria-hidden
            className={cn(
              "font-[inherit] text-[13px] tabular-nums",
              rating === 3 ? "opacity-70" : "text-faint",
            )}
          >
            {rating}
          </kbd>
        </button>
      ))}
    </div>
  );
}
