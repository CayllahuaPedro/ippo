import { describe, expect, it } from "vitest";
import type { Conversation } from "../types";
import { searchConversations } from "./search-conversations";

const base: Omit<Conversation, "id" | "sentence" | "turns"> = {
  bookId: "book-1",
  bookTitle: "こころ",
  explainIn: "es",
  createdAt: 1,
  updatedAt: 1,
};

const shika: Conversation = {
  ...base,
  id: "shika",
  sentence: "今しかない。",
  focusWord: "しか",
  turns: [
    { id: "l1", role: "learner", text: "¿Qué significa?" },
    {
      id: "t1",
      role: "tutor",
      blocks: [{ index: 0, kind: "prose", done: true, text: "Expresa exclusividad." }],
    },
  ],
};

const naraba: Conversation = {
  ...base,
  id: "naraba",
  sentence: "行くならば、早く。",
  focusWord: "ならば",
  turns: [
    { id: "l2", role: "learner", text: "Explain the conditional" },
    {
      id: "t2",
      role: "tutor",
      blocks: [{ index: 0, kind: "example", done: true, japanese: "雨ならば中止。", gloss: "naraba means if" }],
    },
  ],
};

const all = [shika, naraba];
const ids = (query: string) => searchConversations(all, query).map((c) => c.id);

describe("searchConversations", () => {
  it("returns everything for a blank query", () => {
    expect(searchConversations(all, "  ")).toEqual(all);
  });

  it("matches the sentence", () => {
    expect(ids("今しか")).toEqual(["shika"]);
  });

  it("matches the focus word", () => {
    expect(ids("ならば")).toEqual(["naraba"]);
  });

  it("matches a learner question and tutor prose or example text", () => {
    expect(ids("conditional")).toEqual(["naraba"]);
    expect(ids("exclusividad")).toEqual(["shika"]);
    expect(ids("中止")).toEqual(["naraba"]);
    expect(ids("means if")).toEqual(["naraba"]);
  });

  it("finds a conversation without a text by its question", () => {
    const free = { ...shika, id: "free", sentence: undefined, focusWord: undefined };
    expect(searchConversations([free], "significa")).toEqual([free]);
    expect(searchConversations([free], "undefined")).toEqual([]);
  });

  it("ignores case in Latin text", () => {
    expect(ids("NARABA")).toEqual(["naraba"]);
  });

  it("returns nothing when no field matches", () => {
    expect(ids("ていった")).toEqual([]);
  });
});
