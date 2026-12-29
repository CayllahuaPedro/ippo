import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TutorThread } from "./tutor-thread";

const thread = (onRetry: (() => void) | null) =>
  render(
    <TutorThread turns={[]} thinking={false} waiting={false} error="It failed." onRetry={onRetry} emptyHint="Ask" />,
  );

describe("TutorThread", () => {
  it("offers to try again when that can help", () => {
    thread(vi.fn());
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("shows only the message when it cannot", () => {
    thread(null);
    expect(screen.getByRole("alert").textContent).toBe("It failed.");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});
