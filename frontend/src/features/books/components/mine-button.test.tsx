import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MineButton } from "./mine-button";

describe("MineButton", () => {
  it("adds the word to the deck", async () => {
    const onMine = vi.fn();
    render(<MineButton state="idle" onMine={onMine} />);
    await userEvent.click(screen.getByRole("button", { name: "Add to deck" }));
    expect(onMine).toHaveBeenCalled();
  });

  it("is disabled while checking, saving and once mined", () => {
    const { rerender } = render(<MineButton state="checking" onMine={() => {}} />);
    expect(screen.getByRole("button", { name: "Add to deck" }).hasAttribute("disabled")).toBe(true);
    rerender(<MineButton state="saving" onMine={() => {}} />);
    expect(screen.getByRole("button", { name: "Adding…" }).hasAttribute("disabled")).toBe(true);
    rerender(<MineButton state="mined" onMine={() => {}} />);
    expect(screen.getByRole("button", { name: "In your deck" }).hasAttribute("disabled")).toBe(true);
  });

  it("draws a plus to add and a check once in the deck, keeping the names", () => {
    const { rerender } = render(<MineButton state="idle" onMine={() => {}} />);
    const icon = (name: string) => screen.getByRole("button", { name }).querySelector("svg[aria-hidden='true']");
    expect(icon("Add to deck")?.getAttribute("data-icon")).toBe("plus");
    rerender(<MineButton state="mined" onMine={() => {}} />);
    expect(icon("In your deck")?.getAttribute("data-icon")).toBe("check");
  });

  it("says what adding saves", () => {
    render(<MineButton state="idle" onMine={() => {}} />);
    const id = screen.getByRole("button", { name: "Add to deck" }).getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(id)?.textContent).toBe("Saves this word with the sentence you are reading");
  });

  it("offers a retry after a failed save", () => {
    render(<MineButton state="failed" onMine={() => {}} />);
    expect(screen.getByRole("button", { name: "Could not save. Try again" })).toBeTruthy();
  });

  it("sends a signed-out reader to sign in", () => {
    render(<MineButton state="signed-out" onMine={() => {}} />);
    expect(screen.getByRole("link", { name: "Sign in to add cards" }).getAttribute("href")).toBe("/sign-in");
  });
});
