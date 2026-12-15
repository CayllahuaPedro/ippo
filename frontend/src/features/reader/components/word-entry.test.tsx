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
    expect(container.textContent).not.toContain("Card front");
    expect(container.textContent).not.toContain("back: gloss and this sentence");
    expect(container.textContent).toContain("frequency rank 892");
    expect(screen.getByRole("button", { name: "Add to SRS" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ask the tutor" })).toBeTruthy();
    expect(screen.getByText("learning")).toBeTruthy();
  });

  it("explains what adding saves without a line on the card", () => {
    renderEntry();
    const add = screen.getByRole("button", { name: "Add to SRS" });
    expect(add.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(add.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Saves this word with the sentence you are reading",
    );
  });

  it("draws an icon on each button without changing its name", () => {
    renderEntry();
    for (const name of ["Add to SRS", "Ask the tutor"]) {
      const svg = screen.getByRole("button", { name }).querySelector("svg");
      expect(svg?.getAttribute("aria-hidden")).toBe("true");
    }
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
    renderEntry({
      labels: {
        addToSrs: "Añadir al SRS",
        askTutor: "Preguntar al tutor",
        senses: "Significados",
        states: { unknown: "desconocida", known: "conocida", learning: "aprendiendo", selected: "seleccionada" },
      },
    });
    expect(screen.getByRole("button", { name: "Añadir al SRS" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Preguntar al tutor" })).toBeTruthy();
    expect(screen.getByText("aprendiendo")).toBeTruthy();
    expect(screen.getByRole("list", { name: "Significados" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Añadir al SRS" }).getAttribute("aria-describedby")).toBeTruthy();
  });
});

describe("WordEntry header", () => {
  it("shows the pitch pattern with its number", () => {
    renderEntry();
    expect(screen.getByText("Odaka [2]")).toBeTruthy();
  });

  it("lists each sense as its own numbered item", () => {
    renderEntry({ entry: { ...dictionary.yuki, glosses: ["to drop", "to lose", "to omit"] } });
    const senses = within(screen.getByRole("list", { name: "Meanings" })).getAllByRole("listitem");
    expect(senses.map((item) => item.textContent)).toEqual(["to drop", "to lose", "to omit"]);
  });

  it("overlines the high mora and marks the drop", () => {
    const { container } = renderEntry({ entry: { ...dictionary.yuki, kana: "おとす", accent: 2 } });
    const moras = [...container.querySelectorAll("[data-mora]")];
    expect(moras.map((mora) => [mora.textContent, mora.getAttribute("data-mora")])).toEqual([
      ["お", "low"],
      ["と", "drop"],
      ["す", "low"],
    ]);
  });

  it("draws one mark per mora, not per character", () => {
    const { container } = renderEntry({ entry: { ...dictionary.yuki, kana: "きょう", accent: 1 } });
    const moras = [...container.querySelectorAll("[data-mora]")];
    expect(moras.map((mora) => [mora.textContent, mora.getAttribute("data-mora")])).toEqual([
      ["きょ", "drop"],
      ["う", "low"],
    ]);
  });

  it("draws no contour when the pitch is unknown", () => {
    const { container } = renderEntry({ entry: { ...dictionary.yuki, accent: null, pitchLabel: "Pitch unknown" } });
    expect(container.querySelectorAll("[data-mora]")).toHaveLength(0);
  });
});

describe("WordEntry from a real dictionary", () => {
  it("leaves out the frequency rank when it is unknown", () => {
    const { container } = renderEntry({ entry: { ...dictionary.yuki, frequencyRank: null } });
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
        accent: null,
        pitchLabel: null,
        parts: [
          { id: "jmdict:1", lemma: "今", kana: "いま", gloss: "now", accent: 1, pitchLabel: "Atamadaka [1]" },
          { id: "jmdict:2", lemma: "ない", kana: "ない", gloss: "nonexistent" },
        ],
      },
    });
    expect(container.textContent).not.toContain("Pitch unknown");
    expect(container.textContent).not.toContain("Odaka");
    const items = within(screen.getByRole("list", { name: "Parts" })).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["今いまAtamadaka [1]now", "ないないnonexistent"]);
    expect(items[0].querySelector("[data-mora='drop']")?.textContent).toBe("い");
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
