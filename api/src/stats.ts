import type { CardState } from "./srs";
import { dayIndexOf, type StudyDay } from "./study-day";

export const HEATMAP_DAYS = 365;
export const FORECAST_DAYS = 30;
const MATURE_DAYS = 21;
const AGAIN = 1;
const REVIEW_STATE = 2;

export type LoggedReview = {
  rating: number;
  reviewedAt: Date;
  elapsedDays: number;
  /** From the schedule before the review; null for logs older than those snapshots. */
  previousState: number | null;
  previousInterval: number | null;
};

export type DayCount = { date: string; count: number };
export type Recall = { passed: number; total: number };
export type Retention = { days: number; young: Recall; mature: Recall };

const zeros = (days: readonly StudyDay[]): DayCount[] => days.map(({ date }) => ({ date, count: 0 }));

export function heatmapOf(reviews: readonly LoggedReview[], days: readonly StudyDay[]): DayCount[] {
  const counts = zeros(days);
  for (const { reviewedAt } of reviews) {
    const day = counts[dayIndexOf(days, reviewedAt)];
    if (day) day.count += 1;
  }
  return counts;
}

/** Cards due on each day, overdue ones today. New cards wait for the daily limit, not for a date. */
export function forecastOf(cards: readonly { due: Date; state: CardState }[], days: readonly StudyDay[]): DayCount[] {
  const counts = zeros(days);
  const today = days[0];
  for (const { due, state } of cards) {
    if (state === "new" || !today) continue;
    const day = counts[due < today.start ? 0 : dayIndexOf(days, due)];
    if (day) day.count += 1;
  }
  return counts;
}

/** Without a snapshot, a day or more since the last review stands in for the review state. */
const testedMemory = (review: LoggedReview) =>
  review.previousState === null ? review.elapsedDays >= 1 : review.previousState === REVIEW_STATE;

/** Anki's true retention: of the cards that came back after graduating, how many were remembered. */
export function retentionOf(reviews: readonly LoggedReview[], days: readonly StudyDay[], windows = [7, 30, 365]): Retention[] {
  return windows.map((length) => {
    const since = days.at(-length)?.start ?? days[0]?.start;
    const result: Retention = { days: length, young: { passed: 0, total: 0 }, mature: { passed: 0, total: 0 } };
    for (const review of reviews) {
      if (!since || review.reviewedAt < since || !testedMemory(review)) continue;
      const interval = review.previousInterval ?? review.elapsedDays;
      const group = interval < MATURE_DAYS ? result.young : result.mature;
      group.total += 1;
      if (review.rating !== AGAIN) group.passed += 1;
    }
    return result;
  });
}
