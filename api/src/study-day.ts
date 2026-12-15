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

export function studyDayStart(at: Date, timeZone: string): Date {
  const { year, month, day } = wallClockOf(new Date(at.getTime() - DAY_STARTS_AT_HOUR * HOUR_MS), timeZone);
  const wall = Date.UTC(year, month - 1, day, DAY_STARTS_AT_HOUR);
  const guess = wall - offsetAt(wall, timeZone);
  return new Date(wall - offsetAt(guess, timeZone));
}
