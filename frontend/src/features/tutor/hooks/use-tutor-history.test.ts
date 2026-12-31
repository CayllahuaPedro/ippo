import { act, renderHook, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { type ConversationStore, openConversations } from "../model/conversation-store";
import type { Conversation } from "../types";
import { useTutorHistory } from "./use-tutor-history";

const conversation = (id: string, sentence: string, updatedAt: number): Conversation => ({
  id,
  bookId: "book-1",
  bookTitle: "こころ",
  sentence,
  explainIn: "es",
  turns: [],
  createdAt: updatedAt,
  updatedAt,
});

describe("useTutorHistory", () => {
  let store: ConversationStore;

  beforeEach(async () => {
    store = await openConversations({ factory: new IDBFactory() });
  });

  it("reloads the list when it becomes active", async () => {
    const { result, rerender } = renderHook(({ active }) => useTutorHistory(store, active), {
      initialProps: { active: false },
    });
    await store.save(conversation("c-1", "今しかない。", 1));

    rerender({ active: true });

    await waitFor(() => expect(result.current.results.map((c) => c.id)).toEqual(["c-1"]));
  });

  it("filters by query", async () => {
    await store.save(conversation("c-1", "今しかない。", 1));
    await store.save(conversation("c-2", "行くならば。", 2));
    const { result } = renderHook(() => useTutorHistory(store, true));
    await waitFor(() => expect(result.current.results).toHaveLength(2));

    act(() => result.current.setQuery("しか"));

    expect(result.current.results.map((c) => c.id)).toEqual(["c-1"]);
  });

  it("remove deletes from the store and from results", async () => {
    await store.save(conversation("c-1", "今しかない。", 1));
    const { result } = renderHook(() => useTutorHistory(store, true));
    await waitFor(() => expect(result.current.results).toHaveLength(1));

    await act(() => result.current.remove("c-1"));

    expect(result.current.results).toEqual([]);
    expect(await store.list()).toEqual([]);
  });

  it("stays empty without a store", () => {
    const { result } = renderHook(() => useTutorHistory(null, true));
    expect(result.current.recent).toEqual([]);
    expect(result.current.results).toEqual([]);
  });
});
