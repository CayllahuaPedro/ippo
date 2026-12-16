import { afterEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("NEXT_PUBLIC_TUTOR_API", "http://tutor.test");
const { streamTutor } = await import("./stream");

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
