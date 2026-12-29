import { describe, expect, it } from "vitest";
import type { TutorAsk } from "../types";
import { askBody } from "./ask-body";

const ASK: TutorAsk = {
  question: "why しか?",
  focusWord: "しか",
  level: "N4",
  knownWords: 1842,
  explainIn: "es",
  history: [],
};

describe("askBody", () => {
  it("names fields the way the backend reads them", () => {
    expect(askBody(ASK)).toEqual({
      question: "why しか?",
      focus_word: "しか",
      sentence: null,
      book_title: null,
      level: "N4",
      known_words: 1842,
      explain_in: "es",
      history: [],
    });
  });

  it("sends the sentence when there is one", () => {
    expect(askBody({ ...ASK, sentence: "今しかない。" }).sentence).toBe("今しかない。");
  });

  it("cuts a long book title without splitting a character", () => {
    expect(askBody({ ...ASK, bookTitle: "こころ" }).book_title).toBe("こころ");
    expect(askBody({ ...ASK, bookTitle: "あ".repeat(250) }).book_title).toBe("あ".repeat(200));
    expect(askBody({ ...ASK, bookTitle: `${"あ".repeat(199)}𠮷` }).book_title).toBe("あ".repeat(199));
  });

  it("drops the oldest turns until the history fits in 12,000 characters", () => {
    const history = Array.from({ length: 5 }, (_, n) => [
      { id: `l${n}`, role: "learner" as const, text: `q${n}` },
      {
        id: `t${n}`,
        role: "tutor" as const,
        blocks: [{ index: 0, kind: "prose" as const, done: true, text: "x".repeat(4_000) }],
      },
    ]).flat();

    const sent = askBody({ ...ASK, history }).history as { role: string; text: string }[];

    expect(sent.reduce((sum, message) => sum + message.text.length, 0)).toBeLessThanOrEqual(12_000);
    expect(sent).toHaveLength(4);
    expect(sent[0]).toEqual({ role: "learner", text: "q3" });
  });

  it("sends a learner turn as its text", () => {
    const body = askBody({ ...ASK, history: [{ id: "l1", role: "learner", text: "hola" }] });

    expect(body.history).toEqual([{ role: "learner", text: "hola" }]);
  });

  it("sends a finished tutor turn as one JSON line per block", () => {
    const body = askBody({
      ...ASK,
      history: [
        { id: "l1", role: "learner", text: "hola" },
        {
          id: "t1",
          role: "tutor",
          blocks: [
            { index: 0, kind: "prose", done: true, text: "Solo ahora." },
            { index: 1, kind: "example", done: true, japanese: "今しかない", gloss: "solo ahora" },
          ],
        },
      ],
    });

    expect(body.history).toEqual([
      { role: "learner", text: "hola" },
      {
        role: "tutor",
        text: '{"kind":"prose","text":"Solo ahora."}\n{"kind":"example","japanese":"今しかない","gloss":"solo ahora"}',
      },
    ]);
  });

  it("leaves out a tutor turn that stopped mid-answer", () => {
    const body = askBody({
      ...ASK,
      history: [
        { id: "l1", role: "learner", text: "hola" },
        {
          id: "t1",
          role: "tutor",
          blocks: [
            { index: 0, kind: "prose", done: true, text: "Solo" },
            { index: 1, kind: "prose", done: false, text: "aho" },
          ],
        },
      ],
    });

    expect(body.history).toEqual([{ role: "learner", text: "hola" }]);
  });

  it("sends at most the last 20 messages, starting with the learner", () => {
    const history = Array.from({ length: 15 }, (_, n) => [
      { id: `l${n}`, role: "learner" as const, text: `q${n}` },
      {
        id: `t${n}`,
        role: "tutor" as const,
        blocks: [{ index: 0, kind: "prose" as const, done: true, text: `a${n}` }],
      },
    ]).flat();

    const sent = askBody({ ...ASK, history }).history as { role: string; text: string }[];

    expect(sent).toHaveLength(20);
    expect(sent[0]).toEqual({ role: "learner", text: "q5" });
  });

  it("leaves out an answer too long for the backend to take back", () => {
    const body = askBody({
      ...ASK,
      history: [
        { id: "l1", role: "learner", text: "hola" },
        { id: "t1", role: "tutor", blocks: [{ index: 0, kind: "prose", done: true, text: "x".repeat(8000) }] },
      ],
    });

    expect(body.history).toEqual([{ role: "learner", text: "hola" }]);
  });
});
