import type { Queue } from "../types";

export const primary =
  "flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-[15px] text-on-accent no-underline transition-colors hover:bg-accent-hover";

export const outline =
  "flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-accent bg-ground px-5 py-2.5 text-[15px] text-accent no-underline transition-colors hover:bg-tint";

export const field =
  "rounded-[var(--radius-control)] border border-hairline bg-ground px-3 py-2 text-[16px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent";

export const textLink =
  "text-[15px] text-muted no-underline transition-colors hover:text-accent";

export const backLink =
  "-ml-1 flex w-fit items-center gap-1 rounded-[var(--radius-control)] py-1 pr-2 text-[15px] text-muted no-underline transition-colors hover:text-accent";

export const pageTitle = "min-w-0 text-[28px] leading-tight font-medium tracking-[-0.01em] sm:text-[36px]";

export const QUEUES: { queue: Queue; label: string; mark: string }[] = [
  { queue: "new", label: "New", mark: "decoration-accent/45 decoration-solid decoration-2" },
  { queue: "learning", label: "Learning", mark: "decoration-accent decoration-dotted decoration-2" },
  { queue: "due", label: "Due", mark: "decoration-transparent" },
];
