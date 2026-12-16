const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

export function lastOpenedLabel(lastOpenedAt: number | null, now: number): string {
  if (lastOpenedAt === null) return "Not opened yet";
  const elapsed = Math.max(0, now - lastOpenedAt);
  if (elapsed < MINUTE) return "Opened just now";
  if (elapsed < HOUR) return `Opened ${relative.format(-Math.floor(elapsed / MINUTE), "minute")}`;
  if (elapsed < DAY) return `Opened ${relative.format(-Math.floor(elapsed / HOUR), "hour")}`;
  if (elapsed < WEEK) return `Opened ${relative.format(-Math.floor(elapsed / DAY), "day")}`;
  return `Opened ${date.format(lastOpenedAt)}`;
}

export function progressLabel(progress: number): string {
  const percent = progress >= 1 ? 100 : Math.min(99, Math.round(progress * 100));
  return `${percent}%`;
}

/** The chapter's own title, or null when it only restates its number, as the
 *  "Chapter 3" a book without a table of contents is given on import. */
export function chapterName(titles: string[], index: number): string | null {
  const title = titles[index]?.trim();
  if (!title || title.toLowerCase() === `chapter ${index + 1}`) return null;
  return title;
}
