export const MAX_NEW_PER_DAY = 50;

const WHOLE_NUMBER = /^\d+$/;

export function parseNewPerDay(text: string): number | null {
  const trimmed = text.trim();
  if (!WHOLE_NUMBER.test(trimmed)) return null;
  const value = Number(trimmed);
  return value <= MAX_NEW_PER_DAY ? value : null;
}
