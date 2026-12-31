import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import type { Conversation, TutorEvent } from "../types";
import { type ConversationStore, openConversations } from "../model/conversation-store";

const streamTutor = vi.fn();

vi.mock("@/features/tutor/model/stream", async (original) => ({
  ...(await original<typeof import("../model/stream")>()),
  streamTutor: (...args: unknown[]) => streamTutor(...args),
  turnId: (role: string) => `${role}-${(turnId.n += 1)}`,
}));
const turnId = { n: 0 };

const { explainQuestion, useTutorChat } = await import("./use-tutor-chat");
const { TutorLimitError } = await import("../model/stream");
const { useConversationStore } = await import("./use-conversation-store");

const LEARNER = { level: "N4", knownWords: 1842, explainIn: "es" as const };
const BOOK = { bookId: "book-1", bookTitle: "こころ" };
const TOPIC = { ...BOOK, sentence: "今しかない。", focusWord: "しか" };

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

const setup = () => renderHook(() => useTutorChat(LEARNER, null));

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

  it("offers a retry after a failure, but not after the daily limit", async () => {
    streamTutor.mockImplementation(async function* () {
      throw new Error("Can't reach the tutor.");
    });
    const { result } = setup();
    act(() => result.current.send("Why?"));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.canRetry).toBe(true);

    streamTutor.mockImplementation(async function* () {
      throw new TutorLimitError(21_000);
    });
    act(() => result.current.send("Why?"));
    await waitFor(() => expect(result.current.error).toContain("in 6 hours"));
    expect(result.current.canRetry).toBe(false);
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
      bookTitle: "こころ",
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
    act(() => result.current.explain({ ...BOOK, sentence: "雪が降った。" }));
    await waitFor(() => expect(result.current.thinking).toBe(false));
    await new Promise((r) => setTimeout(r, 120));

    expect(firstSignal?.aborted).toBe(true);
    expect(JSON.stringify(result.current.turns)).not.toContain("OLD");
    expect(result.current.topic).toEqual({ ...BOOK, sentence: "雪が降った。" });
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

describe("useTutorChat with a conversation store", () => {
  let store: ConversationStore;

  const withStore = () => renderHook(() => useTutorChat(LEARNER, store));
  const settle = async (result: { current: { thinking: boolean } }) =>
    waitFor(() => expect(result.current.thinking).toBe(false));
  const saved = () => store.find("book-1", "今しかない。");

  const stored: Conversation = {
    id: "stored-1",
    ...BOOK,
    sentence: "今しかない。",
    focusWord: "しか",
    explainIn: "es",
    turns: [
      { id: "l-old", role: "learner", text: "¿Qué significa?" },
      { id: "t-old", role: "tutor", blocks: [{ index: 0, kind: "prose", done: true, text: "Antes." }] },
    ],
    createdAt: 10,
    updatedAt: 10,
  };

  beforeEach(async () => {
    store = await openConversations({ factory: new IDBFactory() });
  });

  it("saves the conversation once the answer completes", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = withStore();

    act(() => result.current.explain(TOPIC));
    await settle(result);

    await waitFor(async () => expect((await saved())?.turns).toHaveLength(2));
    const record = await saved();
    expect(record).toMatchObject({ bookTitle: "こころ", focusWord: "しか", explainIn: "es" });
    expect(record?.turns[1]).toMatchObject({ role: "tutor", blocks: [{ text: "It adds direction." }] });
  });

  it("appends follow-ups to the same record", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = withStore();
    act(() => result.current.explain(TOPIC));
    await settle(result);
    await waitFor(async () => expect(await saved()).not.toBeNull());
    const first = await saved();

    await new Promise((r) => setTimeout(r, 5));
    act(() => result.current.send("¿Y ないで?"));
    await settle(result);

    await waitFor(async () => expect((await saved())?.turns).toHaveLength(4));
    const second = await saved();
    expect(second?.id).toBe(first?.id);
    expect(second?.createdAt).toBe(first?.createdAt);
    expect(second!.updatedAt).toBeGreaterThan(first!.updatedAt);
  });

  it("reopens a sentence already asked about without asking again", async () => {
    await store.save(stored);
    const { result } = withStore();

    await act(async () => result.current.explain(TOPIC));

    await waitFor(() => expect(result.current.turns).toEqual(stored.turns));
    expect(streamTutor).not.toHaveBeenCalled();
  });

  it("does not save an answer that breaks off", async () => {
    streamTutor.mockImplementation(async function* () {
      yield ANSWER[0];
      yield ANSWER[1];
      throw new Error("connection lost");
    });
    const { result } = withStore();

    act(() => result.current.explain(TOPIC));
    await settle(result);
    await new Promise((r) => setTimeout(r, 20));

    expect(await saved()).toBeNull();
  });

  it("keeps a stored record's earlier turns when a follow-up breaks off", async () => {
    await store.save(stored);
    streamTutor.mockImplementation(async function* () {
      yield ANSWER[0];
      throw new Error("connection lost");
    });
    const { result } = withStore();
    await act(async () => result.current.explain(TOPIC));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));

    act(() => result.current.send("¿Y ないで?"));
    await settle(result);
    await new Promise((r) => setTimeout(r, 20));

    expect((await saved())?.turns).toEqual(stored.turns);
  });

  it("open shows a stored conversation and cancels the answer in flight", async () => {
    streamTutor.mockImplementation(emitting(ANSWER, 20));
    const { result } = withStore();
    const other = { ...stored, sentence: "雪が降った。" };

    act(() => result.current.explain(TOPIC));
    act(() => result.current.open(other));
    await new Promise((r) => setTimeout(r, 120));

    expect(result.current.turns).toEqual(other.turns);
    expect(result.current.topic?.sentence).toBe("雪が降った。");
    expect(result.current.thinking).toBe(false);
  });

  const held = () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    streamTutor.mockImplementation(async function* () {
      yield ANSWER[0];
      await gate;
      yield ANSWER[2];
    });
    return release;
  };

  it("does not ask again about a text whose answer is still arriving", async () => {
    const release = held();
    const { result } = withStore();
    act(() => result.current.explain(TOPIC));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));

    act(() => result.current.explain(TOPIC));
    act(release);
    await settle(result);

    expect(streamTutor).toHaveBeenCalledTimes(1);
    await waitFor(async () => expect((await saved())?.turns).toHaveLength(2));
  });

  it("shows nothing of the previous conversation while it looks for the next", async () => {
    const { result } = withStore();
    act(() => result.current.open(stored));

    act(() => result.current.explain({ ...BOOK, sentence: "雪が降った。" }));

    expect(result.current).toMatchObject({ turns: [], waiting: true, topic: { sentence: "雪が降った。" } });
  });

  it("asks nothing when the learner leaves before the lookup ends", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result, unmount } = withStore();
    act(() => result.current.explain(TOPIC));
    unmount();
    await new Promise((r) => setTimeout(r, 20));
    expect(streamTutor).not.toHaveBeenCalled();
  });

  it("saves a free question without a text", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = withStore();

    act(() => result.current.compose(BOOK));
    expect(result.current.turns).toEqual([]);
    act(() => result.current.send("は or が?"));
    await settle(result);

    await waitFor(async () => expect(await store.list()).toHaveLength(1));
    const [free] = await store.list();
    expect(free).toMatchObject({ bookTitle: "こころ", explainIn: "es" });
    expect(free?.sentence).toBeUndefined();
    expect(streamTutor.mock.calls[0][0]).toMatchObject({ bookTitle: "こころ", history: [] });
    expect(streamTutor.mock.calls[0][0].sentence).toBeUndefined();
  });

  it("starts a second free conversation instead of adding to the first", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = withStore();
    for (const question of ["first", "second"]) {
      act(() => result.current.compose(BOOK));
      act(() => result.current.send(question));
      await settle(result);
    }
    await waitFor(async () => expect(await store.list()).toHaveLength(2));
  });

  it("asks about the attached text, unless it was removed first", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = withStore();

    act(() => result.current.compose({ ...BOOK, sentence: "今しかない。" }));
    act(() => result.current.detach());
    expect(result.current.topic).toEqual(BOOK);

    act(() => result.current.compose({ ...BOOK, sentence: "今しかない。" }));
    act(() => result.current.send("why?"));
    expect(streamTutor.mock.calls[0][0]).toMatchObject({ question: "why?", sentence: "今しかない。" });

    act(() => result.current.detach());
    expect(result.current.topic?.sentence).toBe("今しかない。");
    await settle(result);
  });

  it("still saves what is asked after the open conversation is deleted", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = withStore();
    act(() => result.current.open(stored));
    act(() => result.current.forget(stored.id));
    act(() => result.current.send("new one"));
    await settle(result);

    await waitFor(async () => expect(await store.list()).toHaveLength(1));
    expect((await store.list())[0]?.id).not.toBe(stored.id);
  });

  it("counts the questions left, giving back one that failed", async () => {
    const answering = (fails: boolean) =>
      async function* (_ask: unknown, _signal: unknown, onRemaining: (left: number) => void) {
        onRemaining(fails ? 2 : 3);
        yield ANSWER[0];
        if (fails) throw new Error("connection lost");
        yield ANSWER[2];
      };
    const { result } = withStore();
    expect(result.current.remaining).toBeNull();

    streamTutor.mockImplementation(answering(false));
    act(() => result.current.send("one"));
    await settle(result);
    expect(result.current.remaining).toBe(3);

    streamTutor.mockImplementation(answering(true));
    act(() => result.current.send("two"));
    await settle(result);
    expect(result.current.remaining).toBe(3);
  });

  it("works without a store", async () => {
    streamTutor.mockImplementation(emitting(ANSWER));
    const { result } = setup();

    act(() => result.current.explain(TOPIC));
    await settle(result);

    expect(result.current.turns).toHaveLength(2);
  });
});

describe("useConversationStore", () => {
  it("returns null when opening fails", async () => {
    const { result } = renderHook(() => useConversationStore(() => Promise.reject(new Error("blocked"))));
    await new Promise((r) => setTimeout(r, 10));
    expect(result.current).toBeNull();
  });

  it("returns the store once it opens", async () => {
    const store = await openConversations({ factory: new IDBFactory() });
    const { result } = renderHook(() => useConversationStore(() => Promise.resolve(store)));
    await waitFor(() => expect(result.current).toBe(store));
  });
});
