import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DeckPage from "./page";

const { DeckOverview, ReviewSession } = vi.hoisted(() => ({
  DeckOverview: vi.fn(() => null),
  ReviewSession: vi.fn(() => null),
}));
vi.mock("@/features/review", () => ({ ALL_DECKS: "all", DeckOverview, ReviewSession }));

describe("DeckPage", () => {
  it("shows the overview of the deck named in the route", async () => {
    render(await DeckPage({ params: Promise.resolve({ deck: "bk1" }) }));
    expect(DeckOverview).toHaveBeenCalledWith({ deck: "bk1" }, undefined);
    expect(ReviewSession).not.toHaveBeenCalled();
  });

  it("goes straight to studying every deck", async () => {
    render(await DeckPage({ params: Promise.resolve({ deck: "all" }) }));
    expect(ReviewSession).toHaveBeenCalledWith({ deck: "all" }, undefined);
    expect(DeckOverview).not.toHaveBeenCalled();
  });
});
