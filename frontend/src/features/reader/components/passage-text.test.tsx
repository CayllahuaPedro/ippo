import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PLAIN_MARK } from "../hooks/use-plain-mark";
import { parseTokens } from "../model/tokenize";
import { PassageText } from "./passage-text";

const paragraphs = [{ id: "p", tokens: parseTokens("駅|えき#known@eki の") }];

function renderText(labels?: { lookUp: (word: string) => string }) {
  render(
    <PassageText
      paragraphs={paragraphs}
      mode="learn"
      selectedTokenId={null}
      onSelect={() => {}}
      labels={labels}
    />,
  );
}

describe("PassageText labels", () => {
  it("names word buttons in English by default", () => {
    renderText();
    expect(screen.getByRole("button", { name: "Look up 駅" })).toBeTruthy();
  });

  it("takes the word button name from the labels", () => {
    renderText({ lookUp: (word) => `Buscar ${word}` });
    expect(screen.getByRole("button", { name: "Buscar 駅" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Look up 駅" })).toBeNull();
  });
});

describe("PassageText paragraphs", () => {
  it("marks each paragraph with its id so a reader can find it on screen", () => {
    const { container } = render(
      <PassageText paragraphs={paragraphs} mode="learn" selectedTokenId={null} onSelect={() => {}} />,
    );
    expect(container.querySelector('[data-paragraph="p"]')).toBeTruthy();
  });

  it("marks a paragraph still waiting for analysis as pending", () => {
    const { container } = render(
      <PassageText
        paragraphs={[{ id: "p0", pending: true, tokens: [{ id: "t0", segments: [{ base: "本文" }] }] }]}
        mode="learn"
        selectedTokenId={null}
        onSelect={() => {}}
      />,
    );
    expect(container.querySelector('[data-paragraph="p0"]')?.hasAttribute("data-pending")).toBe(true);
  });
});

describe("PassageText word state", () => {
  const stateOf = (name: string) => screen.getByRole("button", { name }).closest("[data-state]")?.getAttribute("data-state");

  it("marks each word with its own state", () => {
    render(
      <PassageText
        paragraphs={[{ id: "p", tokens: parseTokens("駅|えき#unknown@eki 前|まえ#learning@mae 店|みせ#known@mise") }]}
        mode="learn"
        selectedTokenId={null}
        onSelect={() => {}}
      />,
    );
    expect(stateOf("Look up 駅")).toBe("unknown");
    expect(stateOf("Look up 前")).toBe("learning");
    expect(stateOf("Look up 店")).toBe("known");
  });

  it("marks the selected word over its own state", () => {
    render(
      <PassageText
        paragraphs={[{ id: "p", tokens: parseTokens("駅|えき#unknown@eki") }]}
        mode="learn"
        selectedTokenId="p-t0"
        onSelect={() => {}}
      />,
    );
    expect(stateOf("Look up 駅")).toBe("selected");
  });
});

describe("PassageText proper names", () => {
  it("lets a name be looked up without marking it unknown", () => {
    render(
      <PassageText
        paragraphs={[{ id: "p", tokens: [{ id: "t0", segments: [{ base: "乃木", reading: "のぎ" }], name: true }] }]}
        mode="learn"
        selectedTokenId={null}
        onSelect={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Look up 乃木" }).closest("[data-state]")?.getAttribute("data-state")).toBe("known");
  });
});

describe("PassageText words as part of the text", () => {
  afterEach(() => getSelection()?.removeAllRanges());

  function renderWords() {
    const onSelect = vi.fn();
    render(<PassageText paragraphs={paragraphs} mode="learn" selectedTokenId={null} onSelect={onSelect} />);
    return { onSelect, word: screen.getByRole("button", { name: "Look up 駅" }) };
  }

  it("keeps the text outside anything focusable, or Chrome drops a drag from its first letter", () => {
    renderWords();
    expect(screen.getByText("駅").closest("button, [tabindex]")).toBeNull();
  });

  it("opens a word from the keyboard, even with text selected", async () => {
    const { onSelect, word } = renderWords();
    getSelection()!.selectAllChildren(screen.getByText("駅"));

    await userEvent.tab();
    expect(document.activeElement).toBe(word);
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");

    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("leaves the selection alone when a drag ends on a word", () => {
    const { onSelect } = renderWords();
    const text = screen.getByText("駅");
    fireEvent.pointerDown(text);
    getSelection()!.selectAllChildren(text);

    fireEvent.click(text, { detail: 1 });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("opens a word tapped inside text that was already selected", () => {
    const { onSelect } = renderWords();
    const text = screen.getByText("駅");
    getSelection()!.selectAllChildren(text);

    // Chrome only drops the old selection after the click.
    fireEvent.pointerDown(text);
    fireEvent.click(text, { detail: 1 });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("takes a double click as one tap, leaving the rest to the text selection", () => {
    const { onSelect } = renderWords();
    const text = screen.getByText("駅");
    fireEvent.click(text, { detail: 1 });
    fireEvent.click(text, { detail: 2 });
    fireEvent.click(text, { detail: 3 });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("PassageText selection", () => {
  const marked = (container: HTMLElement) =>
    [...container.querySelectorAll('[data-state="selected"]')].map((element) => {
      const copy = element.cloneNode(true) as Element;
      copy.querySelectorAll("rt").forEach((reading) => reading.remove());
      return copy.textContent;
    });

  it("marks every token inside it, punctuation included, and no other", () => {
    const { container } = render(
      <PassageText
        paragraphs={[
          { id: "p0", tokens: parseTokens("駅|えき#known@eki 、 前|まえ#known@mae の") },
          { id: "p1", tokens: parseTokens("駅|えき#known@eki 、") },
        ]}
        mode="learn"
        selectedTokenId={null}
        selection={{ paragraph: "p0", start: 0, end: 3 }}
        onSelect={() => {}}
      />,
    );
    expect(marked(container)).toEqual(["駅", "、", "前"]);
  });

  it("marks text not split into words without touching it, so the browser's selection stays", () => {
    const highlights = new Map<string, Set<Range>>();
    vi.stubGlobal("CSS", { highlights });
    vi.stubGlobal("Highlight", class extends Set<Range> { constructor(...ranges: Range[]) { super(ranges); } });
    const text = (selection: { paragraph: string; start: number; end: number } | null) => (
      <PassageText
        paragraphs={[{ id: "p0", plain: true, tokens: [{ id: "t0", segments: [{ base: "駅前の古本屋" }] }] }]}
        mode="learn"
        selectedTokenId={null}
        selection={selection}
        onSelect={() => {}}
      />
    );
    const { container, rerender } = render(text(null));
    const node = container.querySelector("p span")!.firstChild;

    rerender(text({ paragraph: "p0", start: 3, end: 5 }));
    expect([...highlights.get(PLAIN_MARK)!].map(String)).toEqual(["古本"]);
    expect(container.querySelector("p span")!.firstChild).toBe(node);
    expect(node?.textContent).toBe("駅前の古本屋");

    rerender(text(null));
    expect(highlights.size).toBe(0);
    vi.unstubAllGlobals();
  });
});
