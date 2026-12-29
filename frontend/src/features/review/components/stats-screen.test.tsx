import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DeckClient, DeckSummary, Stats, StatsClient } from "../types";
import { StatsScreen } from "./stats-screen";

const stats: Stats = {
  heatmap: [
    { date: "2026-12-13", count: 0 },
    { date: "2026-12-14", count: 12 },
  ],
  forecast: [
    { date: "2026-12-14", count: 3 },
    { date: "2026-12-15", count: 1 },
  ],
  retention: [{ days: 7, young: { passed: 8, total: 10 }, mature: { passed: 0, total: 0 } }],
};

const deck = (id: string, title: string): DeckSummary => ({
  id,
  title,
  kind: "web",
  counts: { new: 0, learning: 0, due: 0 },
  total: 1,
  nextDueAt: null,
});
const deckClient: DeckClient = {
  decks: async () => ({ decks: [deck("d1", "Cats"), deck("d2", "Dogs")] }),
  options: vi.fn(),
  saveOptions: vi.fn(),
};
const clientOf = (answer: Stats | "signed-out" = stats) => ({
  stats: vi.fn<StatsClient["stats"]>(async () => answer),
});

describe("StatsScreen", () => {
  it("sums up the year and the coming days", async () => {
    render(<StatsScreen client={clientOf()} deckClient={deckClient} />);
    expect(await screen.findByText("12 reviews in the last year, on 1 day")).toBeTruthy();
    expect(screen.getByText("4 cards due in the next 2 days, not counting new ones")).toBeTruthy();
  });

  it("reads out the day under the pointer", async () => {
    render(<StatsScreen client={clientOf()} deckClient={deckClient} />);
    const map = await screen.findByRole("img", { name: /Reviews per day/ });
    fireEvent.pointerEnter(map.querySelectorAll("g")[1]!);
    expect(screen.getByText("Mon, Dec 14: 12 reviews")).toBeTruthy();
  });

  it("shows retention with its counts, and a dash where nothing was reviewed", async () => {
    render(<StatsScreen client={clientOf()} deckClient={deckClient} />);
    const row = within(await screen.findByRole("row", { name: /Last 7 days/ }));
    const [young, mature, all] = row.getAllByRole("cell");
    expect(young!.textContent).toBe("80%8 of 10");
    expect(mature!.textContent).toContain("No reviews");
    expect(all!.textContent).toBe("80%8 of 10");
  });

  it("narrows everything to one deck", async () => {
    const client = clientOf();
    render(<StatsScreen client={client} deckClient={deckClient} />);
    const pick = async (name: string) => {
      await userEvent.click(await screen.findByRole("combobox", { name: "Deck" }));
      await userEvent.click(await screen.findByRole("option", { name }));
    };

    await pick("Dogs");
    await waitFor(() => expect(client.stats).toHaveBeenLastCalledWith("d2"));

    await pick("All decks");
    await waitFor(() => expect(client.stats).toHaveBeenLastCalledWith(null));
  });

  it("asks a signed-out learner to sign in", async () => {
    render(<StatsScreen client={clientOf("signed-out")} deckClient={deckClient} />);
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
  });
});
