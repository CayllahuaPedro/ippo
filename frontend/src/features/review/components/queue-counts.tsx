import { cn } from "@/lib/cn";
import type { Queue, QueueCounts as Counts } from "../types";

const QUEUES: { queue: Queue; label: string; mark: string }[] = [
  { queue: "new", label: "New", mark: "decoration-accent/45 decoration-solid decoration-2" },
  { queue: "learning", label: "Learning", mark: "decoration-accent decoration-dotted decoration-2" },
  { queue: "due", label: "Due", mark: "decoration-transparent" },
];

type QueueCountsProps = {
  counts: Counts;
  current: Queue | null;
};

export function QueueCounts({ counts, current }: QueueCountsProps) {
  return (
    <ul aria-label="Cards left" className="m-0 flex list-none items-end gap-6 p-0 sm:gap-8">
      {QUEUES.map(({ queue, label, mark }) => (
        <li
          key={queue}
          aria-current={queue === current ? "true" : undefined}
          className="flex flex-col items-center gap-1"
        >
          <span
            className={cn(
              "text-[22px] leading-none font-medium tabular-nums underline underline-offset-[0.32em]",
              queue === current ? "decoration-accent decoration-solid decoration-[3px]" : mark,
              counts[queue] === 0 && "text-faint",
            )}
          >
            {counts[queue]}
          </span>
          <span className="mt-1.5 text-[14px] text-muted">{label}</span>
        </li>
      ))}
    </ul>
  );
}
