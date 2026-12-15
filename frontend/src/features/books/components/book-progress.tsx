import { cn } from "@/lib/cn";
import { progressLabel } from "../model/book-meta";
import type { BookBadge } from "../model/shelf";

type ProgressBarProps = {
  progress: number;
  className?: string;
};

export function ProgressBar({ progress, className }: ProgressBarProps) {
  return (
    <span
      aria-hidden
      className={cn("relative block h-[3px] overflow-hidden rounded-full bg-track", className)}
    >
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-accent"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
    </span>
  );
}

const tagClass = "rounded-[4px] px-1.5 py-px text-[12px] leading-[1.5]";

export function BookState({ badge }: { badge: BookBadge }) {
  if (badge.kind === "new")
    return <span className={cn(tagClass, "self-start bg-tint text-accent")}>New</span>;
  if (badge.kind === "finished") {
    return <span className={cn(tagClass, "self-start border border-hairline text-muted")}>Finished</span>;
  }
  return (
    <span className="flex items-center gap-2.5">
      <ProgressBar progress={badge.progress} className="flex-1" />
      <span className="flex-none text-[12px] text-muted tabular-nums">{progressLabel(badge.progress)}</span>
    </span>
  );
}
