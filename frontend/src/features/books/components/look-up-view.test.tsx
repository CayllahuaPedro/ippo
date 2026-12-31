import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DictionaryEntry, Token } from "@/features/reader";
import type { Lookup } from "../hooks/use-lookup";
import { LookUpView } from "./look-up-view";

const entry: DictionaryEntry = {
  id: "jmdict:1", lemma: "古本", kana: "ふるほん", accent: null, pitchLabel: null, glosses: ["second-hand book"],
  state: "unknown", frequencyRank: null, derivation: ["古本"], kanji: null,
};
const word = (base: string, reading: string): Token => ({ id: base, segments: [{ base, reading }], entryId: "x", word: { surface: base, basicForm: base } });

function show(lookup: Partial<Lookup>, over: { entry?: DictionaryEntry | null; status?: "loading" | "ready" | "not-found" } = {}) {
  const actions = { choose: vi.fn(), back: vi.fn(), lookUpOnly: vi.fn() };
  const props = { onMine: vi.fn(), onToggleKnown: vi.fn() };
  render(
    <LookUpView
      lookup={{ refined: false, only: null, ...actions, ...lookup } as Lookup}
      entry={over.entry === undefined ? entry : over.entry}
      entryStatus={over.status ?? "ready"}
      mineState="idle"
      {...props}
    />,
  );
  return { ...actions, ...props };
}

describe("LookUpView", () => {
  it("keeps adding and marking a word beside its entry", async () => {
    const { onMine, onToggleKnown } = show({ kind: "word", token: word("古本", "ふるほん") });
    expect(screen.getByRole("heading", { name: "古本" })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Add to deck" }));
    await userEvent.click(screen.getByRole("button", { name: /Mark as known/ }));
    expect(onMine).toHaveBeenCalledOnce();
    expect(onToggleKnown).toHaveBeenCalledOnce();
  });

  it("offers neither for a proper name", () => {
    show({ kind: "word", token: word("乃木", "のぎ") }, { entry: { ...entry, name: { kinds: ["surname"] } } });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers the part that was selected", async () => {
    const { lookUpOnly } = show({ kind: "word", token: word("古本", "ふるほん"), only: "本" });
    await userEvent.click(screen.getByRole("button", { name: "Look up only 「本」" }));
    expect(lookUpOnly).toHaveBeenCalledOnce();
  });

  it("lists the words of a phrase and opens one", async () => {
    const words = [word("古本", "ふるほん"), word("雨", "あめ")];
    const { choose } = show({ kind: "words", words }, { entry: null });
    expect(screen.getByText("No single entry for this text. These are its words.")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: /雨/ }));
    expect(choose).toHaveBeenCalledWith(words[1]);
  });

  it("says what has no entry and offers the way back", async () => {
    const { back } = show({ kind: "none", text: "本", refined: true }, { entry: null });
    expect(screen.getByRole("status").textContent).toBe("No entry for 「本」.");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(back).toHaveBeenCalledOnce();
  });

  it("says when the page is still being read, or the dictionary did not open", () => {
    show({ kind: "waiting" }, { entry: null });
    expect(screen.getByText("The dictionary is still reading this page.")).toBeTruthy();
    show({ kind: "failed" }, { entry: null });
    expect(screen.getByText("The dictionary did not open.")).toBeTruthy();
  });

  it("says when a word it was sent to has no entry", () => {
    show({ kind: "word", token: word("古本", "ふるほん") }, { entry: null, status: "not-found" });
    expect(screen.getByRole("status").textContent).toBe("No entry for 「古本」.");
  });
});
