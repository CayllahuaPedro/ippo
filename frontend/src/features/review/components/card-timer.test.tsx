import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CardTimer } from "./card-timer";

describe("CardTimer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts the time on the card in minutes and seconds", () => {
    render(<CardTimer />);
    const timer = screen.getByRole("timer", { name: /time on this card/i });
    expect(timer.textContent).toBe("0:00");

    act(() => vi.advanceTimersByTime(65_000));

    expect(timer.textContent).toBe("1:05");
  });

  it("starts again for the next card", () => {
    const { rerender } = render(<CardTimer key="a" />);
    act(() => vi.advanceTimersByTime(7_000));

    rerender(<CardTimer key="b" />);

    expect(screen.getByRole("timer").textContent).toBe("0:00");
  });
});
