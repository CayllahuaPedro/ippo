import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DeckClient, DeckList as List, DeckSummary } from "../types";
import { DeckList } from "./deck-list";

const book: DeckSummary = {
  id: "bk1",
  title: "吾輩は猫である",
  kind: "epub",
  counts: { new: 2, learning: 1, due: 0 },
  total: 9,
  nextDueAt: null,
};

const video: DeckSummary = {
  id: "yt1",
  title: "Cats of Tokyo",
  kind: "youtube",
  counts: { new: 0, learning: 0, due: 0 },
  total: 4,
  nextDueAt: "2099-01-01T00:00:00.000Z",
};

const client = (...answers: (List | "signed-out" | Error)[]): DeckClient => ({
  decks: vi.fn(async () => {
    const next = answers.length > 1 ? answers.shift()! : answers[0]!;
    if (next instanceof Error) throw next;
    return next;
  }),
  options: vi.fn(),
  saveOptions: vi.fn(),
});

const rowOf = (title: string) => screen.getByRole("link", { name: title }).closest("tr")!;

describe("DeckList", () => {
  it("lists every deck with its new, learning and due counts", async () => {
    render(<DeckList client={client({ decks: [book, video] })} />);

    await screen.findByRole("table", { name: /decks/i });
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Deck",
      "New",
      "Learning",
      "Due",
    ]);
    const cells = within(rowOf("吾輩は猫である")).getAllByRole("cell");
    expect(cells.slice(1).map((c) => c.textContent)).toEqual(["2", "1", "0"]);
  });

  it("links each deck to its own study screen", async () => {
    render(<DeckList client={client({ decks: [book, video] })} />);

    const title = await screen.findByRole("link", { name: "吾輩は猫である" });
    expect(title.getAttribute("href")).toBe("/review/bk1");
    expect(title.getAttribute("lang")).toBe("ja");
    expect(screen.getByRole("link", { name: "Cats of Tokyo" }).getAttribute("lang")).toBeNull();
  });

  it("offers to study every deck when something is due, and totals the cards", async () => {
    render(<DeckList client={client({ decks: [book, video] })} />);

    expect((await screen.findByRole("link", { name: /study all/i })).getAttribute("href")).toBe("/review/all");
    expect(screen.getByText("13 cards in 2 decks")).toBeTruthy();
  });

  it("hides Study all when nothing is due", async () => {
    render(<DeckList client={client({ decks: [video] })} />);

    await screen.findByRole("table", { name: /decks/i });
    expect(screen.queryByRole("link", { name: /study all/i })).toBeNull();
    expect(screen.getByText("All caught up for today")).toBeTruthy();
    expect(screen.getByText(/next due in/i)).toBeTruthy();
  });

  it("leaves the total out when one deck already states its own count", async () => {
    render(<DeckList client={client({ decks: [video] })} />);

    await screen.findByRole("table", { name: /decks/i });
    expect(screen.queryByText(/cards? in 1 deck/)).toBeNull();
  });

  it("explains how to make a deck when there are none", async () => {
    render(<DeckList client={client({ decks: [] })} />);

    expect(await screen.findByRole("heading", { name: /no decks yet/i })).toBeTruthy();
    expect(screen.getByText(/Añadir al mazo/)).toBeTruthy();
    expect(screen.getByText(/Add to deck/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("asks a signed-out learner to sign in", async () => {
    render(<DeckList client={client("signed-out")} />);
    expect((await screen.findByRole("link", { name: /sign in/i })).getAttribute("href")).toBe("/sign-in");
  });

  it("offers to try again when the decks fail to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<DeckList client={client(new Error("down"), { decks: [book] })} />);

    await userEvent.click(await screen.findByRole("button", { name: /try again/i }));

    expect(await screen.findByRole("link", { name: "吾輩は猫である" })).toBeTruthy();
  });
});
