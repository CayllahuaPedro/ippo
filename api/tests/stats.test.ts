import { describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import type { Database } from "../src/db/client";
import * as schema from "../src/db/schema";
import { forecastOf, heatmapOf, type LoggedReview, retentionOf } from "../src/stats";
import { dayIndexOf, studyDays, studyDayStart } from "../src/study-day";
import { authAs, createTestEnvironment, createUserWithSession, minedWord } from "./support";

const NOW = new Date("2026-12-14T15:00:00Z");
const DAY = 86_400_000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);

const review = (override: Partial<LoggedReview> = {}): LoggedReview => ({
  rating: 3,
  reviewedAt: NOW,
  elapsedDays: 5,
  previousState: 2,
  previousInterval: 5,
  ...override,
});

describe("studyDays", () => {
  it("counts days from today, each running from 4 a.m. to the next 4 a.m.", () => {
    const days = studyDays(NOW, "America/Argentina/Buenos_Aires", -1, 1);
    expect(days.map((d) => d.date)).toEqual(["2026-12-13", "2026-12-14", "2026-12-15"]);
    expect(days[1]!.start).toEqual(studyDayStart(NOW, "America/Argentina/Buenos_Aires"));
    expect(days[1]!.start.toISOString()).toBe("2026-12-14T07:00:00.000Z");
    expect(days[1]!.end).toEqual(days[2]!.start);
  });

  it("belongs to the previous date until 4 a.m.", () => {
    const [today] = studyDays(new Date("2026-12-14T06:59:00Z"), "America/Argentina/Buenos_Aires", 0, 0);
    expect(today!.date).toBe("2026-12-13");
  });

  it("stays contiguous over a clock change", () => {
    const days = studyDays(new Date("2026-03-10T15:00:00Z"), "America/New_York", -4, 0);
    const hours = days.map((d) => (d.end.getTime() - d.start.getTime()) / 3_600_000);
    expect(days.map((d) => d.date)).toEqual(["2026-03-06", "2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10"]);
    expect(hours).toEqual([24, 23, 24, 24, 24]);
  });

  it("finds the day of an instant, on both of its edges", () => {
    const days = studyDays(NOW, "UTC", -2, 0);
    expect(dayIndexOf(days, days[1]!.start)).toBe(1);
    expect(dayIndexOf(days, new Date(days[1]!.end.getTime() - 1))).toBe(1);
    expect(dayIndexOf(days, new Date(days[0]!.start.getTime() - 1))).toBe(-1);
    expect(dayIndexOf(days, days[2]!.end)).toBe(-1);
  });
});

describe("heatmapOf and forecastOf", () => {
  it("counts reviews on their study day, with a zero for the days off", () => {
    const days = studyDays(NOW, "UTC", -2, 0);
    const reviews = [ago(0), ago(0), ago(2), ago(9)].map((reviewedAt) => review({ reviewedAt }));
    expect(heatmapOf(reviews, days).map((d) => d.count)).toEqual([1, 0, 2]);
  });

  it("puts overdue cards on today and leaves out new and far ones", () => {
    const days = studyDays(NOW, "UTC", 0, 2);
    const due = (days: number, state: "new" | "review" | "learning" = "review") => ({ due: ago(-days), state });
    const cards = [due(-10), due(0, "learning"), due(1), due(2), due(3), due(-1, "new")];
    expect(forecastOf(cards, days).map((d) => d.count)).toEqual([2, 1, 1]);
  });
});

describe("retentionOf", () => {
  const days = studyDays(NOW, "UTC", -364, 0);
  const week = (reviews: LoggedReview[]) => retentionOf(reviews, days)[0]!;

  it("splits young from mature at a 21-day interval, and only Again fails", () => {
    const reviews = [
      review({ previousInterval: 20.9, rating: 2 }),
      review({ previousInterval: 20.9, rating: 1 }),
      review({ previousInterval: 21, rating: 4 }),
    ];
    expect(week(reviews)).toEqual({ days: 7, young: { passed: 1, total: 2 }, mature: { passed: 1, total: 1 } });
  });

  it("ignores new, learning and relearning reviews", () => {
    expect(week([0, 1, 3].map((previousState) => review({ previousState }))).young.total).toBe(0);
  });

  it("judges logs without a snapshot by the days since the last review", () => {
    const old = { previousState: null, previousInterval: null };
    const reviews = [review({ ...old, elapsedDays: 0.01 }), review({ ...old, elapsedDays: 1 }), review({ ...old, elapsedDays: 40 })];
    expect(week(reviews)).toMatchObject({ young: { total: 1 }, mature: { total: 1 } });
  });

  it("covers the last 7, 30 and 365 study days", () => {
    const reviews = [0, 6, 7, 29, 30, 364].map((n) => review({ reviewedAt: ago(n) }));
    expect(retentionOf(reviews, days).map((r) => [r.days, r.young.total])).toEqual([[7, 2], [30, 4], [365, 6]]);
  });
});

describe("GET /api/stats", () => {
  const json = (body: unknown, user: { token: string }) => ({
    method: "POST",
    headers: { ...authAs(user), "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  async function reviewedCard() {
    const { app, db } = await createTestEnvironment({ now: () => NOW });
    const alice = await createUserWithSession(db);
    const { card } = await (await app.request("/api/cards", json(minedWord(), alice))).json();
    await app.request("/api/reviews", json({ cardId: card.id, rating: 3 }, alice));
    const stats = async (query = "", user = alice) =>
      (await app.request(`/api/stats${query}`, { headers: authAs(user) })).json();
    return { app, db, alice, card, stats };
  }

  const total = (days: { count: number }[]) => days.reduce((sum, day) => sum + day.count, 0);
  const graduate = (db: Database, cardId: string) =>
    db.update(schema.cardSchedule).set({ state: 2, scheduledDays: 5 }).where(eq(schema.cardSchedule.cardId, cardId));

  it("needs a session", async () => {
    const { app } = await createTestEnvironment();
    expect((await app.request("/api/stats")).status).toBe(401);
  });

  it("covers a year back and 30 days ahead, ending and starting today", async () => {
    const { stats } = await reviewedCard();
    const { heatmap, forecast } = await stats();
    expect([heatmap.length, forecast.length]).toEqual([365, 30]);
    expect(heatmap.at(-1)).toEqual({ date: "2026-12-14", count: 1 });
    expect(forecast[0].date).toBe("2026-12-14");
    expect(total(forecast)).toBe(1);
  });

  it("reads the state and interval a card had before the review", async () => {
    const { app, db, alice, card, stats } = await reviewedCard();
    expect((await stats()).retention[0].young.total).toBe(0);
    await graduate(db, card.id);
    await app.request("/api/reviews", json({ cardId: card.id, rating: 1 }, alice));
    expect((await stats()).retention[0].young).toEqual({ passed: 0, total: 1 });
  });

  it("keeps a deleted card's reviews but not its due date", async () => {
    const { app, alice, card, stats } = await reviewedCard();
    await app.request(`/api/cards/${card.id}`, { method: "DELETE", headers: authAs(alice) });
    const { heatmap, forecast } = await stats();
    expect([total(heatmap), total(forecast)]).toEqual([1, 0]);
  });

  it("narrows to one deck, and never shows another user's numbers", async () => {
    const { app, db, alice, stats } = await reviewedCard();
    const { decks } = await (await app.request("/api/decks", { headers: authAs(alice) })).json();
    expect(total((await stats(`?deck=${decks[0].id}`)).heatmap)).toBe(1);
    expect(total((await stats("?deck=other")).heatmap)).toBe(0);
    expect(total((await stats("", await createUserWithSession(db, "Bob"))).heatmap)).toBe(0);
  });
});
