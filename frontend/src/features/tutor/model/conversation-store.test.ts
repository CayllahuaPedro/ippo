import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import type { Conversation } from "../types";
import { type ConversationStore, openConversations } from "./conversation-store";

const conversation = (overrides: Partial<Conversation> = {}): Conversation => ({
  id: "c-1",
  bookId: "book-1",
  bookTitle: "こころ",
  sentence: "今しかない。",
  focusWord: "しか",
  explainIn: "es",
  turns: [{ id: "learner-1", role: "learner", text: "¿Qué significa?" }],
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

describe("conversation store", () => {
  let store: ConversationStore;

  beforeEach(async () => {
    store = await openConversations({ factory: new IDBFactory() });
  });

  it("starts empty", async () => {
    expect(await store.list()).toEqual([]);
  });

  it("finds a conversation by book and sentence", async () => {
    const saved = conversation();
    await store.save(saved);
    expect(await store.find("book-1", "今しかない。")).toEqual(saved);
  });

  it("keeps the same sentence in two books apart", async () => {
    await store.save(conversation({ id: "c-1", bookId: "book-1" }));
    await store.save(conversation({ id: "c-2", bookId: "book-2" }));
    expect((await store.find("book-2", "今しかない。"))?.id).toBe("c-2");
    expect(await store.find("book-3", "今しかない。")).toBeNull();
  });

  it("finds the latest of several about the same text", async () => {
    await store.save(conversation({ id: "c-1", updatedAt: 1 }));
    await store.save(conversation({ id: "c-2", updatedAt: 3 }));
    await store.save(conversation({ id: "c-3", updatedAt: 2 }));
    expect((await store.find("book-1", "今しかない。"))?.id).toBe("c-2");
  });

  it("keeps a conversation that has no text", async () => {
    const free = conversation({ sentence: undefined, focusWord: undefined });
    await store.save(free);
    expect(await store.list()).toEqual([free]);
  });

  it("lists newest first", async () => {
    await store.save(conversation({ id: "c-1", sentence: "一", updatedAt: 1 }));
    await store.save(conversation({ id: "c-3", sentence: "三", updatedAt: 3 }));
    await store.save(conversation({ id: "c-2", sentence: "二", updatedAt: 2 }));
    expect((await store.list()).map((c) => c.id)).toEqual(["c-3", "c-2", "c-1"]);
  });

  it("replaces a record saved again with the same id", async () => {
    await store.save(conversation());
    const longer = conversation({
      turns: [...conversation().turns, { id: "learner-2", role: "learner", text: "¿Y ないで?" }],
      updatedAt: 2,
    });
    await store.save(longer);
    const all = await store.list();
    expect(all).toHaveLength(1);
    expect(all[0].turns).toHaveLength(2);
  });

  it("removes a conversation", async () => {
    await store.save(conversation());
    await store.remove("c-1");
    expect(await store.find("book-1", "今しかない。")).toBeNull();
    expect(await store.list()).toEqual([]);
  });
});
