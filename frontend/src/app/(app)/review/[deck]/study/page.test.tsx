import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DeckStudyPage from "./page";

const { ReviewSession } = vi.hoisted(() => ({ ReviewSession: vi.fn(() => null) }));
vi.mock("@/features/review", () => ({ ReviewSession }));

describe("DeckStudyPage", () => {
  it("studies the deck named in the route", async () => {
    render(await DeckStudyPage({ params: Promise.resolve({ deck: "bk1" }) }));
    expect(ReviewSession).toHaveBeenCalledWith({ deck: "bk1" }, undefined);
  });
});
