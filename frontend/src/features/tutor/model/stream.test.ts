import { afterEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("NEXT_PUBLIC_TUTOR_API", "http://tutor.test");
const { streamTutor, TutorLimitError } = await import("./stream");

afterEach(() => vi.unstubAllGlobals());

const ASK = { question: "q", level: "N4", knownWords: 1, explainIn: "es" as const, history: [] };

describe("streamTutor", () => {
  it("reports a validation failure as words, not as an object", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ detail: [{ loc: ["body", "history"], msg: "too long" }] }, { status: 422 }),
      ),
    );

    const next = streamTutor(ASK).next();

    await expect(next).rejects.toThrow("The tutor is unreachable (422).");
  });

  it("asks a learner who is not signed in to sign in", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "unauthorized" }, { status: 401 })));

    await expect(streamTutor(ASK).next()).rejects.toThrow("Sign in to ask the tutor.");
  });

  it("sends the session to an API on another origin", async () => {
    const request = vi.fn(async () => Response.json({}, { status: 401 }));
    vi.stubGlobal("fetch", request);

    await streamTutor(ASK).next().catch(() => {});

    expect(request).toHaveBeenCalledWith(
      "http://tutor.test/tutor",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it.each([
    [86_400, "in 24 hours"],
    [21_000, "in 6 hours"],
    [3_600, "in 1 hour"],
    [3_590, "in 1 hour"],
    [90, "in 2 minutes"],
    [20, "in 1 minute"],
    [undefined, "later"],
  ])("says when to come back after the daily limit (%s seconds)", async (retryAfter, when) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "rate_limited", retryAfter }, { status: 429 })));

    const failure = await streamTutor(ASK).next().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(TutorLimitError);
    expect((failure as Error).message).toBe(`You've used today's 50 questions. You can ask again ${when}.`);
  });

  it("reports how many questions are left", async () => {
    const answer = new Response("event: done\ndata: {}\n\n", { headers: { "x-tutor-remaining": "3" } });
    vi.stubGlobal("fetch", vi.fn(async () => answer));
    const onRemaining = vi.fn();

    await streamTutor(ASK, undefined, onRemaining).next();

    expect(onRemaining).toHaveBeenCalledExactlyOnceWith(3);
  });

  it("treats a stream that ends without done as an answer that broke off", async () => {
    const body = 'event: start\ndata: {"type":"start","index":0,"kind":"prose"}\n\n';
    vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 200 })));

    const read = async () => {
      for await (const event of streamTutor(ASK)) void event;
    };

    await expect(read()).rejects.toThrow("The tutor stopped answering.");
  });
});

describe("turnId", () => {
  it("does not repeat ids after a reload, so stored turns never collide with new ones", async () => {
    const before = (await import("./stream")).turnId("learner");
    vi.resetModules();
    const after = (await import("./stream")).turnId("learner");
    expect(after).not.toBe(before);
    expect(after.startsWith("learner-")).toBe(true);
  });
});
