import { DefaultScheduler, type Grade } from "ts-fsrs";
import type { cardSchedule } from "./db/schema";

type Scheduler = Awaited<ReturnType<typeof DefaultScheduler<"FSRS-7">>>;
type SchedulerCard = Parameters<Scheduler["review"]>[0]["card"];
export type ScheduleRow = typeof cardSchedule.$inferSelect;
export type StoredSchedule = Omit<ScheduleRow, "due" | "lastReview"> & {
  due: string;
  lastReview: string | null;
};

const DAY_MS = 86_400_000;

let scheduler: Promise<Scheduler> | undefined;
const getScheduler = () => (scheduler ??= DefaultScheduler());

const toRow = (cardId: string, card: SchedulerCard): ScheduleRow => ({
  cardId,
  due: new Date(card.dueAt),
  stability: card.stability,
  stabilityFast: card.stabilityFast,
  difficulty: card.difficulty,
  reps: card.reps,
  lapses: card.lapses,
  state: card.state,
  scheduleStatus: card.scheduleStatus,
  scheduledDays: card.scheduledDays,
  learningStep: card.learningStep ?? 0,
  lastReview: card.lastReviewAt ? new Date(card.lastReviewAt) : null,
});

const fromRow = (row: ScheduleRow): SchedulerCard => ({
  cardId: row.cardId,
  dueAt: row.due,
  stability: row.stability,
  stabilityFast: row.stabilityFast,
  difficulty: row.difficulty,
  reps: row.reps,
  lapses: row.lapses,
  state: row.state as SchedulerCard["state"],
  scheduleStatus: row.scheduleStatus as SchedulerCard["scheduleStatus"],
  scheduledDays: row.scheduledDays,
  learningStep: row.learningStep,
  lastReviewAt: row.lastReview,
});

export const toStoredSchedule = (row: ScheduleRow): StoredSchedule => ({
  ...row,
  due: row.due.toISOString(),
  lastReview: row.lastReview?.toISOString() ?? null,
});

export const fromStoredSchedule = (stored: StoredSchedule): ScheduleRow => ({
  ...stored,
  due: new Date(stored.due),
  lastReview: stored.lastReview ? new Date(stored.lastReview) : null,
});

export async function newSchedule(cardId: string, now: Date): Promise<ScheduleRow> {
  return toRow(cardId, (await getScheduler()).newCard({ now, cardId }));
}

export async function reviewSchedule(row: ScheduleRow, grade: Grade, now: Date) {
  const { card } = (await getScheduler()).review({ card: fromRow(row), grade, now });
  const schedule = toRow(row.cardId, card);
  const elapsedDays = row.lastReview ? (now.getTime() - row.lastReview.getTime()) / DAY_MS : 0;
  return { schedule, elapsedDays };
}

export type CardState = "new" | "learning" | "review" | "relearning";
export type Intervals = Record<"1" | "2" | "3" | "4", string>;

const STATES: readonly CardState[] = ["new", "learning", "review", "relearning"];

export const cardState = (row: ScheduleRow): CardState => STATES[row.state] ?? "new";

export async function previewSchedule(row: ScheduleRow, now: Date): Promise<Intervals> {
  const preview = (await getScheduler()).preview({ card: fromRow(row), now });
  const entries = Array.from(preview, ({ grade, card }) => [String(grade), new Date(card.dueAt).toISOString()]);
  return Object.fromEntries(entries) as Intervals;
}
