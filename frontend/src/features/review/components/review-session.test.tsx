import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { DeckClient, DeckOptions, DueCards, ReviewClient } from "../types";
import { ReviewSession } from "./review-session";

const neko = {
  id: "c1",
  word: "猫",
  reading: "ねこ",
  gloss: "cat, feline",
  sentence: "猫が好きです",
  source: {
    kind: "youtube" as const,
    title: "Cats of Tokyo",
    url: "https://www.youtube.com/watch?v=abc",
    position: "83",
  },
  due: "2026-12-14T10:00:00.000Z",
  state: "new" as const,
  pitchAccent: null,
  sentenceRuby: null,
  translation: "",
  notes: "",
  flag: 0 as const,
  intervals: {
    "1": "2026-12-14T10:01:00.000Z",
    "2": "2026-12-14T10:06:00.000Z",
    "3": "2026-12-14T10:10:00.000Z",
    "4": "2026-12-18T10:00:00.000Z",
  },
};

function client(...answers: (DueCards | "signed-out" | "missing")[]) {
  return {
    due: vi.fn(async () => (answers.length > 1 ? answers.shift()! : answers[0]!)),
    review: vi.fn(async () => ({ reviewId: "r1" })),
    undo: vi.fn(async (): Promise<"ok" | "not-undoable"> => "ok"),
    edit: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  } satisfies ReviewClient;
}

const deckClient = (options: DeckOptions): DeckClient => ({
  decks: vi.fn(),
  options: vi.fn(async () => options),
  saveOptions: vi.fn(),
});

describe("ReviewSession", () => {
  it("shows the word in its sentence and keeps the answer hidden until revealed", async () => {
    render(<ReviewSession client={client({ cards: [neko], nextDueAt: null })} />);

    expect(await screen.findByRole("heading", { name: "猫" })).toBeTruthy();
    expect(screen.getByText("が好きです", { exact: false })).toBeTruthy();
    expect(screen.queryByText("cat, feline")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /show answer/i }));

    expect(screen.getByText("cat, feline")).toBeTruthy();
    expect(screen.getByText("ねこ")).toBeTruthy();
    const source = screen.getByRole("link", { name: /Cats of Tokyo/ });
    expect(source.getAttribute("href")).toBe("https://www.youtube.com/watch?v=abc&t=83s");
    expect(source.textContent).toContain("YouTube · 1:23");
  });

  it("counts the new, learning and due queues and underlines the current one", async () => {
    const review = { ...neko, id: "c2", word: "犬", state: "review" as const };
    render(<ReviewSession client={client({ cards: [review, neko], nextDueAt: null })} />);

    const counts = await screen.findByRole("list", { name: /cards left/i });
    expect(within(counts).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "1New",
      "0Learning",
      "1Due",
    ]);
    expect(within(counts).getByText("Due").closest("li")?.getAttribute("aria-current")).toBe("true");
  });

  it("shows the answer below a rule and the four grades once revealed", async () => {
    render(<ReviewSession client={client({ cards: [neko], nextDueAt: null })} />);
    await userEvent.click(await screen.findByRole("button", { name: /show answer/i }));

    expect(screen.getByRole("separator")).toBeTruthy();
    expect(screen.getByRole("group", { name: /how well did you remember it/i })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /show answer/i })).toBeNull();
  });

  it("rates the card and finishes the session when nothing else is due", async () => {
    const api = client(
      { cards: [neko], nextDueAt: null },
      { cards: [], nextDueAt: "2099-01-01T00:00:00.000Z" },
    );
    render(<ReviewSession client={api} />);
    await userEvent.click(await screen.findByRole("button", { name: /show answer/i }));
    await userEvent.click(screen.getByRole("button", { name: /good/i }));

    expect(api.review).toHaveBeenCalledWith("c1", 3);
    expect(await screen.findByText(/all caught up/i)).toBeTruthy();
    expect(screen.getByText(/1 card reviewed/i)).toBeTruthy();
  });

  it("asks a signed-out learner to sign in", async () => {
    render(<ReviewSession client={client("signed-out")} />);
    expect((await screen.findByRole("link", { name: /sign in/i })).getAttribute("href")).toBe("/sign-in");
  });

  it("explains how to fill an empty deck", async () => {
    render(<ReviewSession client={client({ cards: [], nextDueAt: null })} />);
    expect(await screen.findByText(/Ippo for Chrome/)).toBeTruthy();
    expect(screen.getByText(/Añadir al mazo/)).toBeTruthy();
  });

  it("studies one deck under its title, with a way back to its overview", async () => {
    const api = client({
      cards: [neko],
      nextDueAt: null,
      deck: { id: "bk1", title: "吾輩は猫である", kind: "epub" },
    });
    render(<ReviewSession client={api} deckClient={deckClient({ newPerDay: 20, showTimer: false })} deck="bk1" />);

    expect(await screen.findByRole("heading", { level: 1, name: "吾輩は猫である" })).toBeTruthy();
    expect(api.due).toHaveBeenCalledWith("bk1");
    expect(screen.getByRole("link", { name: /overview/i }).getAttribute("href")).toBe("/review/bk1");
  });

  it("studies every deck together", async () => {
    const api = client({ cards: [neko], nextDueAt: null, deck: null });
    render(<ReviewSession client={api} deck="all" />);

    expect(await screen.findByRole("heading", { level: 1, name: "All decks" })).toBeTruthy();
    expect(api.due).toHaveBeenCalledWith(undefined);
    expect(screen.getByRole("link", { name: /decks/i }).getAttribute("href")).toBe("/review");
  });

  it("goes back to the deck's overview when the deck is finished", async () => {
    render(
      <ReviewSession
        client={client({ cards: [], nextDueAt: "2099-01-01T00:00:00.000Z" })}
        deckClient={deckClient({ newPerDay: 20, showTimer: false })}
        deck="bk1"
      />,
    );
    expect((await screen.findByRole("link", { name: /back to the deck/i })).getAttribute("href")).toBe("/review/bk1");
  });

  it("goes back to the decks when every deck is finished", async () => {
    render(<ReviewSession client={client({ cards: [], nextDueAt: null })} deck="all" />);
    expect((await screen.findByRole("link", { name: /back to decks/i })).getAttribute("href")).toBe("/review");
  });

  it("times each card when the deck asks for a timer", async () => {
    render(
      <ReviewSession
        client={client({ cards: [neko], nextDueAt: null })}
        deckClient={deckClient({ newPerDay: 20, showTimer: true })}
        deck="bk1"
      />,
    );

    expect((await screen.findByRole("timer", { name: /time on this card/i })).textContent).toBe("0:00");
  });

  it("shows no timer when the deck does not ask for one", async () => {
    const decks = deckClient({ newPerDay: 20, showTimer: false });
    render(<ReviewSession client={client({ cards: [neko], nextDueAt: null })} deckClient={decks} deck="bk1" />);

    await screen.findByRole("heading", { name: "猫" });
    await waitFor(() => expect(decks.options).toHaveBeenCalledWith("bk1"));
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("says when a deck is not there", async () => {
    render(
      <ReviewSession
        client={client("missing")}
        deckClient={{ ...deckClient({ newPerDay: 20, showTimer: false }), options: vi.fn(async () => "missing" as const) }}
        deck="nope"
      />,
    );
    expect(await screen.findByRole("heading", { name: /deck isn.t here/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /back to decks/i }).getAttribute("href")).toBe("/review");
  });
});

describe("ReviewSession card actions", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  });

  const other = { ...neko, id: "c2", word: "犬" };

  // jsdom has no Popover API, so the opened menu's items stay hidden to the accessibility tree.
  const menuItem = async (name: string) => {
    await userEvent.click(screen.getByRole("button", { name: "Card actions" }));
    return screen.getByRole("button", { name, hidden: true });
  };

  it("edits the card from the E key and shows the change", async () => {
    const api = client({ cards: [neko, other], nextDueAt: null });
    render(<ReviewSession client={api} />);
    await screen.findByRole("heading", { name: "猫" });

    await userEvent.keyboard("e");
    const editor = await screen.findByRole("dialog", { name: "Edit card" });
    await userEvent.type(within(editor).getByLabelText("Meaning"), ", kitty");
    await userEvent.keyboard("3");
    await userEvent.click(within(editor).getByRole("button", { name: "Save" }));

    expect(api.edit).toHaveBeenCalledWith("c1", { gloss: "cat, feline, kitty3" });
    expect(api.review).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.keyboard(" ");
    expect(screen.getByText("cat, feline, kitty3")).toBeTruthy();
  });

  it("asks inside the page before deleting, then moves on", async () => {
    const api = client({ cards: [neko, other], nextDueAt: null });
    render(<ReviewSession client={api} />);
    await screen.findByRole("heading", { name: "猫" });

    await userEvent.click(await menuItem("Delete card"));
    const confirm = await screen.findByRole("dialog", { name: "Delete this card?" });
    expect(api.remove).not.toHaveBeenCalled();
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(api.remove).toHaveBeenCalledWith("c1");
    expect(await screen.findByRole("heading", { name: "犬" })).toBeTruthy();
  });

  it("keeps the card when the deletion is cancelled", async () => {
    const api = client({ cards: [neko, other], nextDueAt: null });
    render(<ReviewSession client={api} />);
    await screen.findByRole("heading", { name: "猫" });

    await userEvent.keyboard("{Control>}{Delete}{/Control}");
    const confirm = await screen.findByRole("dialog", { name: "Delete this card?" });
    await userEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));

    expect(api.remove).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "猫" })).toBeTruthy();
  });

  it("toggles a flag with Ctrl+3 and names it for screen readers", async () => {
    const api = client({ cards: [neko], nextDueAt: null });
    render(<ReviewSession client={api} />);
    await screen.findByRole("heading", { name: "猫" });

    await userEvent.keyboard("{Control>}3{/Control}");
    expect(api.edit).toHaveBeenLastCalledWith("c1", { flag: 3 });
    expect(await screen.findByText("Green flag")).toBeTruthy();

    await userEvent.keyboard("{Control>}3{/Control}");
    expect(api.edit).toHaveBeenLastCalledWith("c1", { flag: 0 });
    await waitFor(() => expect(screen.queryByText("Green flag")).toBeNull());
  });

  it("flags from the card menu", async () => {
    const api = client({ cards: [neko], nextDueAt: null });
    render(<ReviewSession client={api} />);
    await screen.findByRole("heading", { name: "猫" });

    await userEvent.click(await menuItem("Purple flag"));

    expect(api.edit).toHaveBeenCalledWith("c1", { flag: 7 });
  });

  it("offers undo once a card is rated, from the keyboard too", async () => {
    const api = client({ cards: [neko, other], nextDueAt: null });
    render(<ReviewSession client={api} />);
    await screen.findByRole("heading", { name: "猫" });
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();

    await userEvent.keyboard(" ");
    await userEvent.keyboard("3");
    await screen.findByRole("heading", { name: "犬" });
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
    await userEvent.keyboard("{Control>}z{/Control}");

    expect(api.undo).toHaveBeenCalledWith("r1");
    expect(await screen.findByRole("heading", { name: "猫" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).toBeNull());
  });

  it("says the word on reveal, and again from the button or with R", async () => {
    const speaker = {
      watch: (onChange: (available: boolean) => void) => {
        onChange(true);
        return () => {};
      },
      speak: vi.fn(),
      stop: vi.fn(),
    };
    render(<ReviewSession client={client({ cards: [neko], nextDueAt: null })} speaker={speaker} />);
    await screen.findByRole("heading", { name: "猫" });
    expect(speaker.speak).not.toHaveBeenCalled();

    await userEvent.keyboard(" ");
    await userEvent.click(screen.getByRole("button", { name: "Play the word" }));
    await userEvent.keyboard("r");

    expect(speaker.speak.mock.calls).toEqual([["ねこ"], ["ねこ"], ["ねこ"]]);
  });

  it("hides the play button where nothing speaks Japanese", async () => {
    render(<ReviewSession client={client({ cards: [neko], nextDueAt: null })} />);
    await screen.findByRole("heading", { name: "猫" });
    await userEvent.keyboard(" ");
    expect(screen.queryByRole("button", { name: "Play the word" })).toBeNull();
  });

  it("keeps every hint off the front, and shows the whole card on reveal", async () => {
    const rich = {
      ...neko,
      pitchAccent: 1,
      sentenceRuby: [{ base: "猫", reading: "ねこ" }, { base: "が好きです" }],
      translation: "I like cats",
      notes: "From the vlog",
    };
    render(<ReviewSession client={client({ cards: [rich], nextDueAt: null })} />);
    await screen.findByRole("heading", { name: "猫" });
    const sentence = document.querySelector("[data-furi]")!;
    expect(sentence.getAttribute("data-furi")).toBe("off");
    for (const hint of ["Atamadaka [1]", "I like cats", "From the vlog"]) expect(screen.queryByText(hint)).toBeNull();

    await userEvent.keyboard(" ");

    expect(sentence.getAttribute("data-furi")).toBe("always");
    expect(sentence.querySelector("mark rt")?.textContent).toBe("ねこ");
    for (const hint of ["Atamadaka [1]", "I like cats", "From the vlog"]) expect(screen.getByText(hint)).toBeTruthy();
  });
});
