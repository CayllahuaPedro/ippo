import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TutorEvent } from "../types";

const streamTutor = vi.fn();

vi.mock("@/features/tutor/model/stream", () => ({
  streamTutor: (...args: unknown[]) => streamTutor(...args),
  turnId: (role: string) => `${role}-${(turnId.n += 1)}`,
}));
const turnId = { n: 0 };

const { explainQuestion, useTutorChat } = await import("./use-tutor-chat");

const LEARNER = { level: "N4", knownWords: 1842, explainIn: "es" as const };
const TOPIC = { sentence: "今しかない。", focusWord: "しか" };

/** Yields events, pausing between them so a test can observe mid-flight state. */
function emitting(events: TutorEvent[], gapMs = 0) {
  return async function* () {
    for (const event of events) {
      if (gapMs) await new Promise((r) => setTimeout(r, gapMs));
      yield event;
    }
  };
}

const ANSWER: TutorEvent[] = [
  { type: "start", index: 0, kind: "prose" },
  { type: "delta", index: 0, text: "It adds" },
  { type: "end", index: 0, block: { kind: "prose", text: "It adds direction." } },
];

const setup = () => renderHook(() => useTutorChat(LEARNER));

beforeEach(() => {
  turnId.n = 0;
  streamTutor.mockReset();
});

describe("useTutorChat", () => {
  it("records the learner's question straight away", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();

    act(() => result.current.send("Why 〜ていった?"));

    expect(result.current.turns[0]).toMatchObject({
      role: "learner",
      text: "Why 〜ていった?",
    });
  });

  it("builds the answer from the events it receives", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();

    act(() => result.current.send("Why 〜ていった?"));
    await waitFor(() => expect(result.current.thinking).toBe(false));

    expect(result.current.turns[1]).toMatchObject({
      role: "tutor",
      blocks: [{ kind: "prose", done: true, text: "It adds direction." }],
    });
  });

  it("waits only until the first event arrives", async () => {
    // Driven by hand rather than by timers: the distinction under test is
    // between "nothing yet" and "still arriving", and a sleep cannot express
    // that without racing the assertion.
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    streamTutor.mockImplementation(async function* () {
      yield ANSWER[0];
      await held;
      yield ANSWER[2];
    });
    const { result } = setup();

    act(() => result.current.send("Why?"));
    expect(result.current.waiting).toBe(true);

    // First event in, answer not finished: the dots give way, the answer grows.
    await waitFor(() => expect(result.current.waiting).toBe(false));
    expect(result.current.thinking).toBe(true);

    await act(async () => {
      release();
      await held;
    });
    await waitFor(() => expect(result.current.thinking).toBe(false));
  });

  it("trims and ignores an empty question", () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();

    act(() => result.current.send("   "));

    expect(result.current.turns).toEqual([]);
    expect(streamTutor).not.toHaveBeenCalled();
  });

  it("refuses a second question while one is in flight", async () => {
    streamTutor.mockImplementation(emitting(ANSWER, 20));
    const { result } = setup();

    act(() => result.current.send("first"));
    act(() => result.current.send("second"));

    expect(streamTutor).toHaveBeenCalledTimes(1);
  });

  it("surfaces a failure as an error the reader can act on", async () => {
    streamTutor.mockImplementation(async function* () {
      throw new Error("Can't reach the tutor.");
    });
    const { result } = setup();

    act(() => result.current.send("Why?"));
    await waitFor(() => expect(result.current.error).toBe("Can't reach the tutor."));
    expect(result.current.thinking).toBe(false);
  });

  it("asks the same question again on retry", async () => {
    streamTutor.mockImplementation(async function* () {
      throw new Error("nope");
    });
    const { result } = setup();

    act(() => result.current.send("Why 〜ていった?"));
    await waitFor(() => expect(result.current.error).not.toBeNull());

    streamTutor.mockImplementation(emitting(ANSWER));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.thinking).toBe(false));

    expect(streamTutor.mock.calls.at(-1)?.[0]).toMatchObject({
      question: "Why 〜ていった?",
    });
  });

  it("sends the learner's level so the answer can be pitched to it", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();

    act(() => result.current.send("Why?"));

    expect(streamTutor.mock.calls[0][0]).toMatchObject({
      level: "N4",
      knownWords: 1842,
    });
  });

  it("explains a sentence as a fresh conversation", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();
    act(() => result.current.send("earlier"));
    await waitFor(() => expect(result.current.thinking).toBe(false));

    act(() => result.current.explain(TOPIC));

    expect(result.current.topic).toEqual(TOPIC);
    expect(result.current.turns).toHaveLength(1);
    expect(result.current.turns[0]).toMatchObject({ role: "learner", text: explainQuestion.es });
    expect(streamTutor.mock.calls.at(-1)?.[0]).toMatchObject({
      question: explainQuestion.es,
      sentence: "今しかない。",
      focusWord: "しか",
      explainIn: "es",
      history: [],
    });
  });

  it("asks a follow-up about the same sentence with the conversation so far", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();
    act(() => result.current.explain(TOPIC));
    await waitFor(() => expect(result.current.thinking).toBe(false));
    const earlier = result.current.turns;

    act(() => result.current.send("why しか?"));

    expect(streamTutor.mock.calls.at(-1)?.[0]).toMatchObject({
      question: "why しか?",
      sentence: "今しかない。",
      history: earlier,
    });
  });

  it("drops the old answer when another sentence is explained mid-answer", async () => {
    let firstSignal: AbortSignal | undefined;
    streamTutor.mockImplementationOnce((_ask: unknown, signal: AbortSignal) => {
      firstSignal = signal;
      return emitting(
        [
          { type: "start", index: 0, kind: "prose" },
          { type: "end", index: 0, block: { kind: "prose", text: "OLD" } },
        ],
        30,
      )();
    });
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();

    act(() => result.current.explain(TOPIC));
    act(() => result.current.explain({ sentence: "雪が降った。" }));
    await waitFor(() => expect(result.current.thinking).toBe(false));
    await new Promise((r) => setTimeout(r, 120));

    expect(firstSignal?.aborted).toBe(true);
    expect(JSON.stringify(result.current.turns)).not.toContain("OLD");
    expect(result.current.topic).toEqual({ sentence: "雪が降った。" });
  });

  it("retries a failed follow-up with the same history and no extra turn", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();
    act(() => result.current.explain(TOPIC));
    await waitFor(() => expect(result.current.thinking).toBe(false));
    const earlier = result.current.turns;

    streamTutor.mockImplementation(async function* () {
      throw new Error("nope");
    });
    act(() => result.current.send("why しか?"));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    const turnsAfterFailure = result.current.turns.length;

    streamTutor.mockImplementation(emitting(ANSWER));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.thinking).toBe(false));

    expect(streamTutor.mock.calls.at(-1)?.[0]).toMatchObject({ question: "why しか?", history: earlier });
    expect(result.current.turns.filter((turn) => turn.role === "learner")).toHaveLength(2);
    expect(turnsAfterFailure).toBe(3);
  });

  it("takes back an answer that broke off, so a retry shows only the new one", async () => {
    streamTutor.mockImplementation(async function* () {
      yield ANSWER[0];
      yield ANSWER[2];
      throw new Error("The tutor stopped answering.");
    });
    const { result } = setup();

    act(() => result.current.explain(TOPIC));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.turns.filter((turn) => turn.role === "tutor")).toHaveLength(0);

    streamTutor.mockImplementation(emitting(ANSWER));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.thinking).toBe(false));

    expect(result.current.turns.filter((turn) => turn.role === "tutor")).toHaveLength(1);
  });

  it("clears the thread and the error", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();

    act(() => result.current.send("Why?"));
    await waitFor(() => expect(result.current.thinking).toBe(false));
    act(() => result.current.clear());

    expect(result.current.turns).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("abandons an answer the learner has moved on from", async () => {
    streamTutor.mockImplementation(emitting(ANSWER, 30));
    const { result } = setup();

    act(() => result.current.send("first"));
    await waitFor(() => expect(result.current.waiting).toBe(false));
    act(() => result.current.clear());
    await new Promise((r) => setTimeout(r, 120));

    expect(result.current.turns).toEqual([]);
  });
});
