import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { KnownButton } from "./known-button";

describe("KnownButton", () => {
  it("marks an unknown word as known", async () => {
    const onToggle = vi.fn();
    render(<KnownButton state="unknown" onToggle={onToggle} />);
    const button = screen.getByRole("button", { name: "Mark as known" });
    expect(button.getAttribute("aria-keyshortcuts")).toBe("K");
    await userEvent.click(button);
    expect(onToggle).toHaveBeenCalled();
  });

  it("offers to undo a known word", () => {
    render(<KnownButton state="known" onToggle={() => {}} />);
    expect(screen.getByRole("button", { name: "Mark as unknown" })).toBeTruthy();
  });

  it("draws a check to mark as known and an undo to take it back", () => {
    const { rerender } = render(<KnownButton state="unknown" onToggle={() => {}} />);
    const icon = (name: string) => screen.getByRole("button", { name }).querySelector("svg[aria-hidden='true']");
    expect(icon("Mark as known")?.getAttribute("data-icon")).toBe("check");
    rerender(<KnownButton state="known" onToggle={() => {}} />);
    expect(icon("Mark as unknown")?.getAttribute("data-icon")).toBe("undo");
  });

  it("stays out of the way of a word being learned", () => {
    const { container } = render(<KnownButton state="learning" onToggle={() => {}} />);
    expect(container.textContent).toBe("");
  });
});
