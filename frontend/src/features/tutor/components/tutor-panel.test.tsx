import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type TutorChat, type TutorTopic, useTutorChat } from "../hooks/use-tutor-chat";
import { type ConversationStore, openConversations } from "../model/conversation-store";
import type { Conversation } from "../types";
import { TutorPanel } from "./tutor-panel";

const BOOK = { bookId: "book-1", bookTitle: "こころ" };
const conversation = (n: number, sentence?: string): Conversation => ({
  id: `c-${n}`,
  ...BOOK,
  sentence,
  explainIn: "es",
  turns: [{ id: `learner-${n}`, role: "learner", text: `Question ${n}` }],
  createdAt: n,
  updatedAt: n,
});

let store: ConversationStore;
let chat: TutorChat;
const onShow = vi.fn();
const onClose = vi.fn();

function Panel({ kept, selected = true, few }: { kept: ConversationStore | null; selected?: boolean; few?: number }) {
  chat = useTutorChat({ level: "N4", knownWords: 0, explainIn: "es" }, kept);
  return (
    <TutorPanel
      chat={few === undefined ? chat : { ...chat, remaining: few }}
      store={kept}
      onNew={() => chat.compose(BOOK)}
      onOpen={chat.open}
      onRemoveText={chat.detach}
      onShow={selected ? onShow : null}
      onClose={onClose}
    />
  );
}

const button = (name: string) => screen.getByRole("button", { name });
const compose = async (topic: TutorTopic) => waitFor(() => chat.compose(topic));

beforeEach(async () => {
  vi.clearAllMocks();
  store = await openConversations({ factory: new IDBFactory() });
});

describe("TutorPanel", () => {
  it("opens on a new conversation with the three latest, and the rest one step away", async () => {
    for (const n of [1, 2, 3, 4]) await store.save(conversation(n, `文${n}`));
    render(<Panel kept={store} />);

    const earlier = await screen.findByRole("region", { name: "Earlier conversations" });
    expect(within(earlier).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      expect.stringContaining("文4"),
      expect.stringContaining("文3"),
      expect.stringContaining("文2"),
    ]);

    await userEvent.click(button("See all"));
    expect(screen.getByRole("searchbox", { name: "Search conversations" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("opens an earlier conversation, and starts a new one from it", async () => {
    await store.save(conversation(1, "今しかない。"));
    render(<Panel kept={store} />);

    await userEvent.click(await screen.findByText("今しかない。"));
    expect(screen.getByText("Question 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove this text" })).toBeNull();

    await userEvent.type(screen.getByRole("textbox", { name: "Ask the tutor" }), "half a question");
    await userEvent.click(button("New conversation"));
    expect(screen.queryByText("Question 1")).toBeNull();
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Ask the tutor" }).value).toBe("");
  });

  it("shows the attached text until it is removed, keeping what was typed", async () => {
    render(<Panel kept={store} />);
    await compose({ ...BOOK, sentence: "古本屋" });
    expect(await screen.findByText("古本屋")).toBeTruthy();
    await userEvent.type(screen.getByRole("textbox"), "why?");

    await userEvent.click(button("Remove this text"));

    expect(screen.queryByText("古本屋")).toBeNull();
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("why?");
  });

  it("leads back to the entry and the translation of the selected text", async () => {
    render(<Panel kept={store} />);
    await compose({ ...BOOK, sentence: "古本屋" });

    await userEvent.click(await screen.findByRole("button", { name: "Look up" }));
    await userEvent.click(button("Translate"));

    expect(onShow.mock.calls).toEqual([["look-up"], ["translate"]]);
  });

  it("does not offer them for text that is no longer selected", async () => {
    render(<Panel kept={store} selected={false} />);
    await compose({ ...BOOK, sentence: "古本屋" });
    await screen.findByText("古本屋");
    expect(screen.queryByRole("button", { name: "Look up" })).toBeNull();
  });

  it("says how many questions are left only when they are few", () => {
    const { rerender } = render(<Panel kept={store} few={4} />);
    expect(screen.queryByText(/left today/)).toBeNull();
    rerender(<Panel kept={store} few={3} />);
    expect(screen.getByText("3 questions left today")).toBeTruthy();
    rerender(<Panel kept={store} few={1} />);
    expect(screen.getByText("1 question left today")).toBeTruthy();
  });

  it("goes to the history and back, and closes", async () => {
    render(<Panel kept={store} />);
    await userEvent.click(button("History"));
    expect(screen.getByRole("searchbox")).toBeTruthy();
    await userEvent.click(button("History"));
    expect(screen.queryByRole("searchbox")).toBeNull();

    await userEvent.click(button("Close tutor"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("clears the open conversation when it is deleted, so nothing writes it back", async () => {
    await store.save(conversation(1, "今しかない。"));
    render(<Panel kept={store} />);
    await userEvent.click(await screen.findByText("今しかない。"));

    await userEvent.click(button("History"));
    await userEvent.click(await screen.findByRole("button", { name: "Delete conversation" }));
    await userEvent.click(button("History"));

    expect(screen.queryByText("Question 1")).toBeNull();
    expect(await store.list()).toEqual([]);
  });

  it("has no history to offer when the browser keeps nothing", () => {
    render(<Panel kept={null} />);
    expect(screen.queryByRole("button", { name: "History" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Earlier conversations" })).toBeNull();
  });
});
