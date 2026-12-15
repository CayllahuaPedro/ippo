import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DeckReviewPage from "./page";

const { ReviewSession } = vi.hoisted(() => ({ ReviewSession: vi.fn(() => null) }));
vi.mock("@/features/review", () => ({ ReviewSession }));

describe("DeckReviewPage", () => {
  it("studies the deck named in the route", async () => {
    render(await DeckReviewPage({ params: Promise.resolve({ deck: "bk1" }) }));
    expect(ReviewSession).toHaveBeenCalledWith({ deck: "bk1" }, undefined);
  });
});
