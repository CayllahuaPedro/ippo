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

const ask = (headers: Record<string, string> = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(ASK),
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

    expect(seen).toEqual([{ url: "https://tutor.test/tutor", secret: "s".repeat(32), body: ASK }]);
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
});
