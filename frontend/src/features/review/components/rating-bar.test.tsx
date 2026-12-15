import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RatingBar } from "./rating-bar";

const now = new Date("2026-12-14T10:00:00Z");
const intervals = {
  "1": "2026-12-14T10:01:00.000Z",
  "2": "2026-12-14T10:06:00.000Z",
  "3": "2026-12-15T10:00:00.000Z",
  "4": "2026-12-18T10:00:00.000Z",
};

describe("RatingBar", () => {
  it("shows each grade with the interval it would schedule and its key", () => {
    render(<RatingBar intervals={intervals} now={now} onRate={() => {}} disabled={false} />);

    const group = screen.getByRole("group", { name: /how well did you remember it/i });
    const buttons = within(group).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-keyshortcuts"))).toEqual(["1", "2", "3", "4"]);
    expect(buttons.map((b) => b.textContent)).toEqual(["1mAgain1", "6mHard2", "1dGood3", "4dEasy4"]);
  });

  it("rates with the chosen grade, and not while saving", async () => {
    const onRate = vi.fn();
    const { rerender } = render(<RatingBar intervals={intervals} now={now} onRate={onRate} disabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: /easy/i }));
    expect(onRate).toHaveBeenCalledWith(4);

    rerender(<RatingBar intervals={intervals} now={now} onRate={onRate} disabled />);
    expect(screen.getByRole("button", { name: /again/i }).hasAttribute("disabled")).toBe(true);
  });
});
