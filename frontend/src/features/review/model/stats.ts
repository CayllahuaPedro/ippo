import type { DayCount, Recall } from "../types";

export type Level = 0 | 1 | 2 | 3 | 4;

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/** 0 for Monday to 6 for Sunday. */
export const weekdayOf = (date: string) => (utc(date).getUTCDay() + 6) % 7;

export const dayLabel = (date: string) =>
  utc(date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

const monthLabel = (date: string) => utc(date).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

/** Shades by quarter of the learner's own studied days, so one huge day doesn't wash out the rest. */
export function levelsOf(days: readonly DayCount[]): Level[] {
  const studied = days.map((d) => d.count).filter((n) => n > 0).sort((a, b) => a - b);
  const quarter = (share: number) => studied[Math.ceil(studied.length * share) - 1] ?? 0;
  const limits = [quarter(0.25), quarter(0.5), quarter(0.75)];
  return days.map(({ count }) => (count === 0 ? 0 : ((1 + limits.filter((limit) => count > limit).length) as Level)));
}

export type HeatmapCell = DayCount & { week: number; weekday: number; level: Level };

/** Lays consecutive days out in columns of weeks, Monday at the top. */
export function heatmapGrid(days: readonly DayCount[]) {
  const offset = days[0] ? weekdayOf(days[0].date) : 0;
  const levels = levelsOf(days);
  const cells: HeatmapCell[] = days.map((day, i) => ({
    ...day,
    week: Math.floor((i + offset) / 7),
    weekday: (i + offset) % 7,
    level: levels[i]!,
  }));
  // A month is named over the first week that starts in it.
  const months = cells
    .filter((cell) => cell.weekday === 0 && Number(cell.date.slice(8)) <= 7)
    .map((cell) => ({ week: cell.week, label: monthLabel(cell.date) }));
  return { cells, months, weeks: Math.ceil((days.length + offset) / 7) };
}

export const totalOf = (days: readonly DayCount[]) => days.reduce((sum, day) => sum + day.count, 0);

/** A round number at or above the tallest column, even so that its half is whole. */
export function axisTop(max: number): number {
  for (let unit = 1; ; unit *= 10) {
    for (const step of [2, 4, 10]) if (step * unit >= max) return step * unit;
  }
}

export const both = (a: Recall, b: Recall): Recall => ({ passed: a.passed + b.passed, total: a.total + b.total });

export const percent = ({ passed, total }: Recall): string | null =>
  total === 0 ? null : `${Math.round((passed / total) * 100)}%`;
