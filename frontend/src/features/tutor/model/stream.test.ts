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
});
