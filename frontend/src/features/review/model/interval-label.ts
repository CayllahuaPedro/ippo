const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

const oneDecimal = (n: number) => String(Math.round(n * 10) / 10);

export function intervalLabel(due: string, now: Date): string {
  const ms = Date.parse(due) - now.getTime();
  if (ms < MINUTE) return "<1m";
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(ms / HOUR);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(ms / DAY);
  if (days < 30) return `${days}d`;
  if (ms < YEAR) return `${Math.max(1, Math.round(ms / MONTH))}mo`;
  return `${oneDecimal(ms / YEAR)}y`;
}
