import { describe, expect, it } from "bun:test";
import { TRANSLATE_LANGUAGES } from "../src/translate-languages";
import type { Translate } from "../src/translator";
import { authAs, createTestEnvironment, createUserWithSession } from "./support";

function google(answer: Translate = async () => ({ translation: "la lluvia" })) {
  const seen: { text: string; to: string }[] = [];
  const translate: Translate = async (text, to) => {
    seen.push({ text, to });
    return answer(text, to);
  };
  return { translate, seen };
}

const ask = (headers: Record<string, string> = {}, body: Record<string, unknown> = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify({ text: "雨", to: "es", ...body }),
});

describe("POST /api/translate", () => {
  it("rejects a learner who is not signed in", async () => {
    const { translate, seen } = google();
    const { app } = await createTestEnvironment({ translate });

    expect((await app.request("/api/translate", ask())).status).toBe(401);
    expect(seen).toEqual([]);
  });

  it("translates the text without the spaces around it", async () => {
    const { translate, seen } = google();
    const { app, db } = await createTestEnvironment({ translate });
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/translate", ask(authAs(alice), { text: "　雨 \n" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ translation: "la lluvia" });
    expect(seen).toEqual([{ text: "雨", to: "es" }]);
  });

  it("refuses text or a language outside the limits without asking Google", async () => {
    const { translate, seen } = google();
    const { app, db } = await createTestEnvironment({ translate });
    const alice = await createUserWithSession(db);

    for (const body of [{ text: " " }, { text: "雨".repeat(301) }, { to: "ja" }, { to: "xx" }]) {
      const res = await app.request("/api/translate", ask(authAs(alice), body));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid" });
    }
    expect(seen).toEqual([]);
    expect((await app.request("/api/translate", ask(authAs(alice), { text: "雨".repeat(300) }))).status).toBe(200);
  });

  it("stops one learner after 200 translations in a day, and nobody else", async () => {
    const { translate, seen } = google();
    const { app, db } = await createTestEnvironment({ translate, now: () => new Date("2026-12-29T10:00:00Z") });
    const alice = await createUserWithSession(db);
    const bob = await createUserWithSession(db, "Bob");

    for (let i = 0; i < 200; i++) {
      expect((await app.request("/api/translate", ask(authAs(alice)))).status).toBe(200);
    }
    const refused = await app.request("/api/translate", ask(authAs(alice)));

    expect(refused.status).toBe(429);
    expect(await refused.json()).toEqual({ error: "rate_limited", retryAfter: 86_400 });
    expect(seen).toHaveLength(200);
    expect((await app.request("/api/translate", ask(authAs(bob)))).status).toBe(200);
  });

  it("does not count a translation that failed", async () => {
    let failing = true;
    const { translate } = google(async () => (failing ? { error: "unavailable" } : { translation: "la lluvia" }));
    const { app, db } = await createTestEnvironment({ translate });
    const alice = await createUserWithSession(db);

    const failed = await app.request("/api/translate", ask(authAs(alice)));
    expect(failed.status).toBe(502);
    expect(await failed.json()).toEqual({ error: "unavailable" });

    failing = false;
    for (let i = 0; i < 200; i++) {
      expect((await app.request("/api/translate", ask(authAs(alice)))).status).toBe(200);
    }
  });

  it("says when the day's budget is used up", async () => {
    const { translate } = google(async () => ({ error: "budget_exhausted" }));
    const { app, db } = await createTestEnvironment({ translate });
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/translate", ask(authAs(alice)));

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "budget_exhausted" });
  });

  it("is unavailable when no key is configured", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/translate", ask(authAs(alice)));

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "unavailable" });
  });
});

describe("TRANSLATE_LANGUAGES", () => {
  it("lists each language once and leaves out Japanese", () => {
    expect(new Set(TRANSLATE_LANGUAGES).size).toBe(TRANSLATE_LANGUAGES.length);
    expect(TRANSLATE_LANGUAGES).not.toContain("ja");
    for (const code of ["es", "en", "pt", "zh-CN", "zh-TW"] as const) expect(TRANSLATE_LANGUAGES).toContain(code);
  });
});
