import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BrowseClient, BrowsedCard, DeckClient } from "../types";
import { CardBrowser } from "./card-browser";

const neko: BrowsedCard = {
  id: "c1",
  word: "猫",
  reading: "ねこ",
  gloss: "cat",
  sentence: "猫が好きです",
  source: { kind: "youtube", title: "Cats of Tokyo", url: "https://www.youtube.com/watch?v=abc", position: "83" },
  due: "2026-12-14T10:00:00.000Z",
  state: "new",
  pitchAccent: null,
  sentenceRuby: null,
  translation: "",
  notes: "",
  flag: 0,
  deckId: "d1",
};
const inu: BrowsedCard = { ...neko, id: "c2", word: "犬", reading: "いぬ", gloss: "dog", flag: 1 };

const deckClient: DeckClient = {
  decks: async () => ({
    decks: [
      { id: "d1", title: "Cats of Tokyo", kind: "youtube", counts: { new: 1, learning: 0, due: 0 }, total: 2, nextDueAt: null },
    ],
  }),
  options: vi.fn(),
  saveOptions: vi.fn(),
};

const fakeClient = (cards: BrowsedCard[] = [neko, inu]) =>
  ({
    cards: vi.fn<BrowseClient["cards"]>(async () => ({ cards, total: cards.length })),
    edit: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  }) satisfies BrowseClient;

describe("CardBrowser", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });

  it("filters by deck and by flag", async () => {
    const client = fakeClient();
    render(<CardBrowser client={client} deckClient={deckClient} />);
    await screen.findByRole("button", { name: "猫" });

    await userEvent.click(screen.getByRole("combobox", { name: "Deck" }));
    await userEvent.click(await screen.findByRole("option", { name: "Cats of Tokyo" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Flag" }));
    await userEvent.click(await screen.findByRole("option", { name: "Red" }));

    await waitFor(() =>
      expect(client.cards).toHaveBeenLastCalledWith({ text: "", deck: "d1", flag: 1 }, 0),
    );
  });

  it("tells cards without a flag from cards with any flag", async () => {
    const client = fakeClient();
    render(<CardBrowser client={client} deckClient={deckClient} />);
    await screen.findByRole("button", { name: "猫" });
    const pick = async (name: string) => {
      await userEvent.click(screen.getByRole("combobox", { name: "Flag" }));
      await userEvent.click(await screen.findByRole("option", { name }));
    };

    await pick("No flag");
    await waitFor(() => expect(client.cards).toHaveBeenLastCalledWith({ text: "", deck: null, flag: 0 }, 0));

    await pick("Any flag");
    await waitFor(() => expect(client.cards).toHaveBeenLastCalledWith({ text: "", deck: null, flag: null }, 0));
  });

  it("opens a card to edit it, and lists the change", async () => {
    const client = fakeClient();
    render(<CardBrowser client={client} deckClient={deckClient} />);
    await userEvent.click(await screen.findByRole("button", { name: "猫" }));

    const panel = screen.getByRole("complementary", { name: "Edit 猫" });
    await userEvent.clear(within(panel).getByLabelText("Meaning"));
    await userEvent.type(within(panel).getByLabelText("Meaning"), "kitty");
    await userEvent.click(within(panel).getByRole("button", { name: "Save" }));

    expect(client.edit).toHaveBeenCalledWith("c1", { gloss: "kitty" });
    await waitFor(() => expect(screen.queryByRole("complementary")).toBeNull());
    expect(screen.getAllByText("kitty").length).toBeGreaterThan(0);
  });

  it("clears a card's flag when its own colour is picked", async () => {
    const client = fakeClient();
    render(<CardBrowser client={client} deckClient={deckClient} />);
    await userEvent.click(await screen.findByRole("button", { name: "犬" }));
    await userEvent.click(screen.getByRole("button", { name: "Red flag" }));
    expect(client.edit).toHaveBeenCalledWith("c2", { flag: 0 });
  });

  it("deletes only after confirming, and takes the card off the list", async () => {
    const client = fakeClient();
    render(<CardBrowser client={client} deckClient={deckClient} />);
    await userEvent.click(await screen.findByRole("button", { name: "猫" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete card" }));
    expect(client.remove).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(client.remove).toHaveBeenCalledWith("c1");
    await waitFor(() => expect(screen.queryByRole("button", { name: "猫" })).toBeNull());
    expect(screen.getByText("1 card")).toBeTruthy();
  });

  it("keeps the editor open and says so when an edit fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const client = fakeClient();
    client.edit.mockRejectedValue(new Error("down"));
    render(<CardBrowser client={client} deckClient={deckClient} />);
    await userEvent.click(await screen.findByRole("button", { name: "猫" }));
    await userEvent.type(screen.getByLabelText("Meaning"), "!");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toContain("didn't save");
  });

  it("tells an empty deck from a search with no results", async () => {
    render(<CardBrowser client={fakeClient([])} deckClient={deckClient} />);
    expect(await screen.findByText("No cards yet")).toBeTruthy();
    await userEvent.type(screen.getByRole("searchbox", { name: "Search cards" }), "x");
    expect(await screen.findByText("No cards match")).toBeTruthy();
  });
});
