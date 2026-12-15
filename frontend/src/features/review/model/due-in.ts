const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const plural = (n: number, unit: string) => `in ${n} ${unit}${n === 1 ? "" : "s"}`;

export function dueIn(at: string, now: Date): string {
  const ms = Date.parse(at) - now.getTime();
  if (ms < MINUTE) return "in less than a minute";
  if (ms < HOUR) return plural(Math.round(ms / MINUTE), "minute");
  if (ms < DAY) return plural(Math.round(ms / HOUR), "hour");
  return plural(Math.round(ms / DAY), "day");
}
