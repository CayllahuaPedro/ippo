import { z } from "zod";

const DAY_STARTS_AT_HOUR = 4;
const HOUR_MS = 3_600_000;

export const studyDayQuery = z.object({ tz: z.string().max(64).optional().catch(undefined) });

export function timeZoneOr(zone: string | undefined, fallback = "UTC"): string {
  if (!zone) return fallback;
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return fallback;
  }
}

function wallClockOf(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)!.value);
  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    asUtc: Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second")),
  };
}

const offsetAt = (instant: number, timeZone: string) =>
  wallClockOf(new Date(instant), timeZone).asUtc - Math.floor(instant / 1000) * 1000;

const HOUR_OFFSET_MS = DAY_STARTS_AT_HOUR * HOUR_MS;

const studyDateOf = (at: Date, timeZone: string) => wallClockOf(new Date(at.getTime() - HOUR_OFFSET_MS), timeZone);

/** Day overflow is fine: the 0th or the 45th roll into the neighbouring month. */
function startOf(year: number, month: number, day: number, timeZone: string): Date {
  const wall = Date.UTC(year, month - 1, day, DAY_STARTS_AT_HOUR);
  const guess = wall - offsetAt(wall, timeZone);
  return new Date(wall - offsetAt(guess, timeZone));
}

export function studyDayStart(at: Date, timeZone: string): Date {
  const { year, month, day } = studyDateOf(at, timeZone);
  return startOf(year, month, day, timeZone);
}

export type StudyDay = { date: string; start: Date; end: Date };

/** The study days from `from` to `to`, counted from today (0), both included. */
export function studyDays(at: Date, timeZone: string, from: number, to: number): StudyDay[] {
  const { year, month, day } = studyDateOf(at, timeZone);
  const starts = Array.from({ length: to - from + 2 }, (_, i) => startOf(year, month, day + from + i, timeZone));
  return starts.slice(0, -1).map((start, i) => ({
    date: new Date(Date.UTC(year, month - 1, day + from + i)).toISOString().slice(0, 10),
    start,
    end: starts[i + 1]!,
  }));
}

/** Which of these consecutive days holds the instant, or -1 when none does. */
export function dayIndexOf(days: readonly StudyDay[], at: Date): number {
  let low = 0;
  let high = days.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (at < days[middle]!.start) high = middle - 1;
    else if (at >= days[middle]!.end) low = middle + 1;
    else return middle;
  }
  return -1;
}
