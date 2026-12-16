import { render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTutorChat } from "../hooks/use-tutor-chat";
import { useTutorHistory } from "../hooks/use-tutor-history";
import { type ConversationStore, openConversations } from "../model/conversation-store";
import type { Conversation } from "../types";
import { TutorHistory } from "./tutor-history";
import { TutorPanel } from "./tutor-panel";

const shika: Conversation = {
  id: "c-1",
  bookId: "book-1",
  bookTitle: "こころ",
  sentence: "今しかない。",
  focusWord: "しか",
  explainIn: "es",
  turns: [{ id: "learner-a", role: "learner", text: "¿Qué significa?" }],
  createdAt: 1,
  updatedAt: 1,
};

const naraba: Conversation = {
  ...shika,
  id: "c-2",
  bookId: "book-2",
  bookTitle: "坊っちゃん",
  sentence: "行くならば、早く。",
  focusWord: "ならば",
  updatedAt: 2,
};

function History({ store, onOpen }: { store: ConversationStore; onOpen: (c: Conversation) => void }) {
  const history = useTutorHistory(store, true);
  return <TutorHistory history={history} onOpen={onOpen} />;
}

function Panel({ store }: { store: ConversationStore }) {
  const chat = useTutorChat({ level: "N4", knownWords: 0, explainIn: "es" }, store);
  return <TutorPanel chat={chat} store={store} />;
}

describe("TutorHistory", () => {
  let store: ConversationStore;

  beforeEach(async () => {
    store = await openConversations({ factory: new IDBFactory() });
  });

  const seed = async () => {
    await store.save(shika);
    await store.save(naraba);
  };

  it("lists conversations with sentence, book title and date", async () => {
    await seed();
    render(<History store={store} onOpen={vi.fn()} />);

    expect(await screen.findByText("今しかない。")).toBeTruthy();
    expect(screen.getByText("行くならば、早く。")).toBeTruthy();
    expect(screen.getByText(/こころ/)).toBeTruthy();
    expect(screen.getByText(/坊っちゃん/)).toBeTruthy();
  });

  it("filters as the learner types", async () => {
    await seed();
    render(<History store={store} onOpen={vi.fn()} />);
    await screen.findByText("今しかない。");

    await userEvent.type(screen.getByRole("searchbox", { name: "Search conversations" }), "しか");

    expect(screen.getByText("今しかない。")).toBeTruthy();
    expect(screen.queryByText("行くならば、早く。")).toBeNull();
  });

  it("shows an empty message when nothing matches", async () => {
    await seed();
    render(<History store={store} onOpen={vi.fn()} />);
    await screen.findByText("今しかない。");

    await userEvent.type(screen.getByRole("searchbox", { name: "Search conversations" }), "ていった");

    expect(screen.getByText("No conversations match.")).toBeTruthy();
  });

  it("says so when there are no conversations yet", async () => {
    render(<History store={store} onOpen={vi.fn()} />);
    expect(await screen.findByText("No conversations yet.")).toBeTruthy();
  });

  it("opens a conversation", async () => {
    await seed();
    const onOpen = vi.fn();
    render(<History store={store} onOpen={onOpen} />);

    await userEvent.click(await screen.findByText("今しかない。"));

    expect(onOpen).toHaveBeenCalledWith(shika);
  });

  it("deletes a conversation", async () => {
    await seed();
    render(<History store={store} onOpen={vi.fn()} />);
    await screen.findByText("今しかない。");

    const [first] = screen.getAllByRole("button", { name: "Delete conversation" });
    await userEvent.click(first);

    await waitFor(() => expect(screen.queryByText("行くならば、早く。")).toBeNull());
    expect(screen.getByText("今しかない。")).toBeTruthy();
  });
});

describe("TutorPanel history", () => {
  let store: ConversationStore;

  beforeEach(async () => {
    store = await openConversations({ factory: new IDBFactory() });
    await store.save(shika);
  });

  it("switches to history and back", async () => {
    render(<Panel store={store} />);

    await userEvent.click(screen.getByRole("button", { name: "History" }));
    expect(await screen.findByRole("searchbox", { name: "Search conversations" })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Back to conversation" }));
    expect(screen.queryByRole("searchbox", { name: "Search conversations" })).toBeNull();
  });

  it("opening a row returns to the thread showing its sentence", async () => {
    render(<Panel store={store} />);

    await userEvent.click(screen.getByRole("button", { name: "History" }));
    await userEvent.click(await screen.findByText("今しかない。"));

    expect(screen.queryByRole("searchbox", { name: "Search conversations" })).toBeNull();
    expect(screen.getByText("今しかない。")).toBeTruthy();
    expect(screen.getByText("¿Qué significa?")).toBeTruthy();
  });

  it("deleting the open conversation clears it so nothing writes it back", async () => {
    render(<Panel store={store} />);
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    await userEvent.click(await screen.findByText("今しかない。"));

    await userEvent.click(screen.getByRole("button", { name: "History" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete conversation" }));
    await userEvent.click(screen.getByRole("button", { name: "Back to conversation" }));

    expect(screen.queryByText("¿Qué significa?")).toBeNull();
    expect(await store.list()).toEqual([]);
  });

  it("hides the history button without a store", () => {
    const { result } = renderHook(() => useTutorChat({ level: "N4", knownWords: 0, explainIn: "es" }, null));
    render(<TutorPanel chat={result.current} store={null} />);
    expect(screen.queryByRole("button", { name: "History" })).toBeNull();
  });
});
