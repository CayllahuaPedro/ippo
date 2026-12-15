import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { dictionary } from "../fixtures";
import { WordEntry } from "./word-popup";

function renderEntry(props: Partial<Parameters<typeof WordEntry>[0]> = {}) {
  return render(
    <WordEntry
      entry={dictionary.yuki}
      added={false}
      onAddToSrs={() => {}}
      onAskTutor={() => {}}
      {...props}
    />,
  );
}

describe("WordEntry labels", () => {
  it("reads in English by default", () => {
    const { container } = renderEntry();
    expect(container.textContent).toContain("Card front 雪 · back: gloss and this sentence · frequency rank 892");
    expect(screen.getByRole("button", { name: "Add to SRS" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ask the tutor" })).toBeTruthy();
    expect(screen.getByText("learning")).toBeTruthy();
  });

  it("names an unknown word", () => {
    renderEntry({ entry: { ...dictionary.yuki, state: "unknown" } });
    expect(screen.getByText("unknown")).toBeTruthy();
  });

  it("says the word is in the SRS once added", () => {
    renderEntry({ added: true });
    expect(screen.getByRole("button", { name: "In your SRS" })).toBeTruthy();
  });

  it("replaces only the labels it is given", () => {
    const { container } = renderEntry({
      labels: {
        addToSrs: "Añadir al SRS",
        askTutor: "Preguntar al tutor",
        cardFront: "Anverso",
        states: { unknown: "desconocida", known: "conocida", learning: "aprendiendo", selected: "seleccionada" },
      },
    });
    expect(screen.getByRole("button", { name: "Añadir al SRS" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Preguntar al tutor" })).toBeTruthy();
    expect(screen.getByText("aprendiendo")).toBeTruthy();
    expect(container.textContent).toContain("Anverso 雪 · back: gloss and this sentence");
  });
});

describe("WordEntry from a real dictionary", () => {
  it("leaves out the frequency rank when it is unknown", () => {
    const { container } = renderEntry({ entry: { ...dictionary.yuki, frequencyRank: null } });
    expect(container.textContent).toContain("back: gloss and this sentence");
    expect(container.textContent).not.toContain("frequency rank");
  });

  it("lets the caller supply its own actions", () => {
    renderEntry({ actions: <button type="button">Añadir al mazo</button> });
    expect(screen.getByRole("button", { name: "Añadir al mazo" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add to SRS" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ask the tutor" })).toBeNull();
  });
});

describe("WordEntry parts", () => {
  it("lists the content parts of an expression under it", () => {
    renderEntry({
      entry: {
        ...dictionary.yuki,
        parts: [
          { id: "jmdict:1171900", lemma: "雨", kana: "あめ", gloss: "rain" },
          { id: "jmdict:1184450", lemma: "降る", kana: "ふる", gloss: "to fall" },
        ],
      },
    });
    const list = screen.getByRole("list", { name: "Parts" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["雨あめrain", "降るふるto fall"]);
  });

  it("shows each part's own pitch and none for the phrase", () => {
    const { container } = renderEntry({
      entry: {
        ...dictionary.yuki,
        pitchDrop: null,
        pitchLabel: null,
        parts: [
          { id: "jmdict:1", lemma: "今", kana: "いま", gloss: "now", pitchDrop: 0, pitchLabel: "Pitch 1" },
          { id: "jmdict:2", lemma: "ない", kana: "ない", gloss: "nonexistent" },
        ],
      },
    });
    expect(container.textContent).not.toContain("Pitch unknown");
    expect(container.textContent).not.toContain("Pitch 2");
    const items = within(screen.getByRole("list", { name: "Parts" })).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["今いまPitch 1now", "ないないnonexistent"]);
  });

  it("keeps the pitch label of a single word", () => {
    const { container } = renderEntry({ entry: { ...dictionary.yuki, pitchLabel: "Pitch unknown" } });
    expect(container.textContent).toContain("Pitch unknown");
  });

  it("shows no parts list for a single word", () => {
    renderEntry();
    expect(screen.queryByRole("list", { name: "Parts" })).toBeNull();
  });
});
