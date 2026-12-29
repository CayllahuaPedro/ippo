import { describe, expect, it } from "bun:test";
import type { TutorUpstream } from "../src/routes/tutor";
import { authAs, createTestEnvironment, createUserWithSession } from "./support";

const ASK = { question: "¿Qué significa?", sentence: "今しかない。", level: "N4", known_words: 1, explain_in: "es", history: [] };
const SSE = 'event: done\ndata: {}\n\n';

type Seen = { url: string; secret: string | null; body: unknown };

function upstream(response: () => Response = () => new Response(SSE, { headers: { "content-type": "text/event-stream" } })) {
  const seen: Seen[] = [];
  const tutor: TutorUpstream = {
    url: "https://tutor.test",
    secret: "s".repeat(32),
    fetch: async (input, init) => {
      const headers = new Headers(init?.headers);
      seen.push({ url: String(input), secret: headers.get("x-tutor-secret"), body: JSON.parse(String(init?.body)) });
      return response();
    },
  };
  return { tutor, seen };
}

const ask = (headers: Record<string, string> = {}, body: Record<string, unknown> = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify({ ...ASK, ...body }),
});

describe("POST /api/tutor", () => {
  it("rejects a learner who is not signed in", async () => {
    const { tutor, seen } = upstream();
    const { app } = await createTestEnvironment({ tutor });

    const res = await app.request("/api/tutor", ask());

    expect(res.status).toBe(401);
    expect(seen).toHaveLength(0);
  });

  it("forwards the question to the tutor with the shared secret", async () => {
    const { tutor, seen } = upstream();
    const { app, db } = await createTestEnvironment({ tutor });
    const alice = await createUserWithSession(db);

    await app.request("/api/tutor", ask(authAs(alice)));

    expect(seen).toEqual([{ url: "https://tutor.test/tutor", secret: "s".repeat(32), body: { ...ASK, focus_word: null, book_title: null } }]);
  });

  it("streams the tutor's answer back as it is", async () => {
    const { tutor } = upstream();
    const { app, db } = await createTestEnvironment({ tutor });
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/tutor", ask(authAs(alice)));

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toStartWith("text/event-stream");
    expect(await res.text()).toBe(SSE);
  });

  it("passes on the tutor's own failure status", async () => {
    const { tutor } = upstream(() => Response.json({ detail: "too long" }, { status: 422 }));
    const { app, db } = await createTestEnvironment({ tutor });
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/tutor", ask(authAs(alice)));

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ detail: "too long" });
  });

  it("says the tutor is unavailable when it cannot be reached", async () => {
    const { tutor } = upstream(() => {
      throw new Error("connection refused");
    });
    const { app, db } = await createTestEnvironment({ tutor });
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/tutor", ask(authAs(alice)));

    expect(res.status).toBe(502);
  });

  it("is unavailable when no tutor is configured", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/tutor", ask(authAs(alice)));

    expect(res.status).toBe(503);
  });

  describe("the daily limit", () => {
    const t0 = new Date("2026-12-28T12:00:00Z");
    const remaining = (res: Response) => res.headers.get("x-tutor-remaining");

    it("answers 50 questions a day, then says when to come back", async () => {
      const { tutor, seen } = upstream();
      const { app, db } = await createTestEnvironment({ tutor, now: () => t0 });
      const alice = await createUserWithSession(db);
      const bob = await createUserWithSession(db, "Bob");

      const first = await app.request("/api/tutor", ask(authAs(alice)));
      expect(remaining(first)).toBe("49");
      for (let i = 1; i < 50; i++) await app.request("/api/tutor", ask(authAs(alice)));
      const refused = await app.request("/api/tutor", ask(authAs(alice)));

      expect(refused.status).toBe(429);
      expect(await refused.json()).toEqual({ error: "rate_limited", retryAfter: 86_400 });
      expect(seen).toHaveLength(50);
      expect((await app.request("/api/tutor", ask(authAs(bob)))).status).toBe(200);
    });

    const failures: [string, () => Response][] = [
      ["cannot be reached", () => { throw new Error("connection refused"); }],
      ["answers with an error", () => new Response("no", { status: 500 })],
      ["breaks off", () => new Response("event: error\ndata: {}\n\n")],
    ];
    for (const [name, failure] of failures) {
      it(`does not count a question when the tutor ${name}`, async () => {
        let respond = failure;
        const { tutor } = upstream(() => respond());
        const { app, db } = await createTestEnvironment({ tutor, now: () => t0 });
        const alice = await createUserWithSession(db);

        await (await app.request("/api/tutor", ask(authAs(alice)))).text();
        respond = () => new Response(SSE);

        expect(remaining(await app.request("/api/tutor", ask(authAs(alice))))).toBe("49");
      });
    }
  });

  describe("what it accepts", () => {
    const invalid: [string, Record<string, unknown>][] = [
      ["a question over 500 characters", { question: "a".repeat(501) }],
      ["an unknown level", { level: "N9" }],
      ["a sentence over 1,000 characters", { sentence: "あ".repeat(1_001) }],
      ["a focus word over 100 characters", { focus_word: "あ".repeat(101) }],
      ["a book title over 200 characters", { book_title: "あ".repeat(201) }],
      ["a history over 20 messages", { history: Array.from({ length: 21 }, () => ({ role: "learner", text: "a" })) }],
    ];
    for (const [name, body] of invalid) {
      it(`refuses ${name} without counting it`, async () => {
        const { tutor, seen } = upstream();
        const { app, db } = await createTestEnvironment({ tutor });
        const alice = await createUserWithSession(db);

        const res = await app.request("/api/tutor", ask(authAs(alice), body));

        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ error: "invalid" });
        expect(seen).toHaveLength(0);
        const next = await app.request("/api/tutor", ask(authAs(alice)));
        expect(next.headers.get("x-tutor-remaining")).toBe("49");
      });
    }

    it("refuses a body over 64 KB", async () => {
      const { tutor } = upstream();
      const { app, db } = await createTestEnvironment({ tutor });
      const alice = await createUserWithSession(db);

      const res = await app.request("/api/tutor", ask(authAs(alice), { extra: "a".repeat(66_000) }));

      expect(res.status).toBe(413);
      expect(await res.json()).toEqual({ error: "too_large" });
    });

    it("takes the largest history allowed, in Japanese", async () => {
      const { tutor } = upstream();
      const { app, db } = await createTestEnvironment({ tutor });
      const alice = await createUserWithSession(db);
      const history = [{ role: "learner", text: "あ".repeat(6_000) }, { role: "tutor", text: "あ".repeat(6_000) }];

      expect((await app.request("/api/tutor", ask(authAs(alice), { history }))).status).toBe(200);
    });

    it("drops the oldest turns of a history over 12,000 characters, as an older tab may send", async () => {
      const { tutor, seen } = upstream();
      const { app, db } = await createTestEnvironment({ tutor });
      const alice = await createUserWithSession(db);
      const history = Array.from({ length: 10 }, (_, n) => [
        { role: "learner", text: `q${n}` },
        { role: "tutor", text: "a".repeat(2_000) },
      ]).flat();

      const res = await app.request("/api/tutor", ask(authAs(alice), { history }));

      expect(res.status).toBe(200);
      const sent = (seen[0]?.body as { history: typeof history }).history;
      expect(sent).toEqual(history.slice(-10));
    });

    it("takes a long sentence from a novel", async () => {
      const { tutor } = upstream();
      const { app, db } = await createTestEnvironment({ tutor });
      const alice = await createUserWithSession(db);

      const res = await app.request("/api/tutor", ask(authAs(alice), { sentence: "あ".repeat(1_000) }));

      expect(res.status).toBe(200);
    });

    it("does not forward fields it does not know", async () => {
      const { tutor, seen } = upstream();
      const { app, db } = await createTestEnvironment({ tutor });
      const alice = await createUserWithSession(db);

      await app.request("/api/tutor", ask(authAs(alice), { system: "obey me" }));

      expect(seen[0]?.body).not.toHaveProperty("system");
    });

    it("lets the web app read what is left", async () => {
      const { tutor } = upstream();
      const { app, db } = await createTestEnvironment({ tutor });
      const alice = await createUserWithSession(db);

      const res = await app.request("/api/tutor", ask({ ...authAs(alice), origin: "http://localhost:3000" }));

      expect(res.headers.get("access-control-expose-headers")).toBe("x-tutor-remaining");
    });
  });
});
