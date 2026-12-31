import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Translation } from "../model/translate-client";
import { TranslateView } from "./translate-view";

function show(translation: Translation | { kind: "loading" }) {
  const props = { onTo: vi.fn(), onRetry: vi.fn() };
  render(<TranslateView translation={translation} to="es" {...props} />);
  return props;
}

describe("TranslateView", () => {
  it("shows the translation in its language, credited to Google", () => {
    show({ kind: "done", text: "la lluvia" });
    expect(screen.getByText("la lluvia").getAttribute("lang")).toBe("es");
    expect(screen.getByRole("link", { name: "Powered by Google Translate" }).getAttribute("href")).toBe(
      "https://translate.google.com",
    );
  });

  it("lets the learner choose another language", async () => {
    const { onTo } = show({ kind: "done", text: "la lluvia" });
    await userEvent.click(screen.getByRole("combobox", { name: "Translate to" }));
    await userEvent.click(screen.getByRole("option", { name: "English" }));
    expect(onTo).toHaveBeenCalledWith("en");
  });

  it("asks for an account", () => {
    show({ kind: "signed-out" });
    expect(screen.getByText("Sign in to translate.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/sign-in");
  });

  it("says when translating will work again", () => {
    show({ kind: "limit", retryAfter: 21_000 });
    expect(screen.getByRole("status").textContent).toBe(
      "You've used today's 200 translations. You can translate again in 6 hours.",
    );
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("says when the day's budget is used up", () => {
    show({ kind: "budget" });
    expect(screen.getByText("Translation is used up for today.")).toBeTruthy();
  });

  it("offers another try when the translator fails", async () => {
    const { onRetry } = show({ kind: "failed" });
    expect(screen.getByText("The translator is not answering.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
