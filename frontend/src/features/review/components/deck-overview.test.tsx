import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DeckClient, DeckOptions, DeckSummary } from "../types";
import { DeckOverview } from "./deck-overview";

const book: DeckSummary = {
  id: "bk1",
  title: "吾輩は猫である",
  kind: "epub",
  counts: { new: 20, learning: 1, due: 3 },
  total: 40,
  nextDueAt: null,
};

const defaults: DeckOptions = { newPerDay: 20, showTimer: false };

function client(overrides: Partial<DeckClient> = {}) {
  return {
    decks: vi.fn(async () => ({ decks: [book] })),
    options: vi.fn(async () => defaults),
    saveOptions: vi.fn(async (_: string, options: DeckOptions) => options),
    ...overrides,
  } satisfies DeckClient;
}

const countsOf = (list: HTMLElement) => within(list).getAllByRole("listitem").map((item) => item.textContent);

describe("DeckOverview", () => {
  it("shows the deck's title, source and what is due today", async () => {
    render(<DeckOverview deck="bk1" client={client()} />);

    const title = await screen.findByRole("heading", { level: 1, name: "吾輩は猫である" });
    expect(title.getAttribute("lang")).toBe("ja");
    expect(screen.getByText(/Book, 40 cards/)).toBeTruthy();
    expect(countsOf(screen.getByRole("list", { name: /due today/i }))).toEqual(["20New", "1Learning", "3Due"]);
  });

  it("starts studying the deck, and leads back to the decks", async () => {
    render(<DeckOverview deck="bk1" client={client()} />);

    expect((await screen.findByRole("link", { name: /study now/i })).getAttribute("href")).toBe("/review/bk1/study");
    expect(screen.getByRole("link", { name: /decks/i }).getAttribute("href")).toBe("/review");
  });

  it("says when the next card is due instead of offering to study an empty day", async () => {
    const resting = { ...book, counts: { new: 0, learning: 0, due: 0 }, nextDueAt: "2099-01-01T00:00:00.000Z" };
    render(<DeckOverview deck="bk1" client={client({ decks: vi.fn(async () => ({ decks: [resting] })) })} />);

    expect(await screen.findByText(/nothing to study right now/i)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /study now/i })).toBeNull();
  });

  it("opens the options with the deck's current values", async () => {
    render(<DeckOverview deck="bk1" client={client()} />);
    const toggle = await screen.findByRole("button", { name: /options/i });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const form = screen.getByRole("form", { name: /deck options/i });
    expect((within(form).getByRole("spinbutton", { name: /new cards per day/i }) as HTMLInputElement).value).toBe(
      "20",
    );
    expect((within(form).getByRole("checkbox", { name: /show a timer/i }) as HTMLInputElement).checked).toBe(false);
  });

  it("saves the options and shows the counts they allow", async () => {
    const api = client({
      decks: vi
        .fn()
        .mockResolvedValueOnce({ decks: [book] })
        .mockResolvedValue({ decks: [{ ...book, counts: { new: 5, learning: 1, due: 3 } }] }),
    });
    render(<DeckOverview deck="bk1" client={api} />);
    await userEvent.click(await screen.findByRole("button", { name: /options/i }));

    const perDay = screen.getByRole("spinbutton", { name: /new cards per day/i });
    await userEvent.clear(perDay);
    await userEvent.type(perDay, "5");
    await userEvent.click(screen.getByRole("checkbox", { name: /show a timer/i }));
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(api.saveOptions).toHaveBeenCalledWith("bk1", { newPerDay: 5, showTimer: true });
    await waitFor(() =>
      expect(countsOf(screen.getByRole("list", { name: /due today/i }))).toEqual(["5New", "1Learning", "3Due"]),
    );
    expect(screen.queryByRole("form", { name: /deck options/i })).toBeNull();
    expect(screen.getByRole("button", { name: /options/i })).toBe(document.activeElement);
  });

  it.each([["51"], ["-1"], ["2.5"], [""]])("refuses %j new cards a day", async (value) => {
    const api = client();
    render(<DeckOverview deck="bk1" client={api} />);
    await userEvent.click(await screen.findByRole("button", { name: /options/i }));

    const perDay = screen.getByRole("spinbutton", { name: /new cards per day/i });
    await userEvent.clear(perDay);
    if (value) await userEvent.type(perDay, value);
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(api.saveOptions).not.toHaveBeenCalled();
    expect(perDay.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/whole number from 0 to 50/i)).toBeTruthy();
  });

  it("says when the options could not be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <DeckOverview deck="bk1" client={client({ saveOptions: vi.fn(async () => Promise.reject(new Error("down"))) })} />,
    );
    await userEvent.click(await screen.findByRole("button", { name: /options/i }));
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn.t save/i);
    expect(screen.getByRole("form", { name: /deck options/i })).toBeTruthy();
  });

  it("closes the options without saving", async () => {
    const api = client();
    render(<DeckOverview deck="bk1" client={api} />);
    await userEvent.click(await screen.findByRole("button", { name: /options/i }));
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByRole("form", { name: /deck options/i })).toBeNull();
    expect(api.saveOptions).not.toHaveBeenCalled();
  });

  it("says when the deck is not there", async () => {
    render(<DeckOverview deck="nope" client={client({ options: vi.fn(async () => "missing" as const) })} />);

    expect(await screen.findByRole("heading", { name: /deck isn.t here/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /back to decks/i }).getAttribute("href")).toBe("/review");
  });

  it("asks a signed-out learner to sign in", async () => {
    render(<DeckOverview deck="bk1" client={client({ decks: vi.fn(async () => "signed-out" as const) })} />);
    expect((await screen.findByRole("link", { name: /sign in/i })).getAttribute("href")).toBe("/sign-in");
  });
});
