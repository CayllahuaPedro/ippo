import { renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useReviewKeys } from "./use-review-keys";

function setup(revealed: boolean) {
  const reveal = vi.fn();
  const rate = vi.fn();
  renderHook(() => useReviewKeys({ revealed, reveal, rate, enabled: true }));
  return { reveal, rate };
}

describe("useReviewKeys", () => {
  it("reveals the answer with the space bar", async () => {
    const { reveal, rate } = setup(false);
    await userEvent.keyboard(" ");
    await userEvent.keyboard("3");
    expect(reveal).toHaveBeenCalledTimes(1);
    expect(rate).not.toHaveBeenCalled();
  });

  it("rates a revealed card with 1 to 4", async () => {
    const { rate } = setup(true);
    await userEvent.keyboard("1");
    await userEvent.keyboard("4");
    await userEvent.keyboard("5");
    expect(rate.mock.calls).toEqual([[1], [4]]);
  });

  it("ignores keys pressed with a modifier", async () => {
    const { rate } = setup(true);
    await userEvent.keyboard("{Control>}1{/Control}");
    expect(rate).not.toHaveBeenCalled();
  });
});
