import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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
  const stateOf = (name: string) => screen.getByRole("button", { name }).getAttribute("data-state");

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
    expect(screen.getByRole("button", { name: "Look up 乃木" }).getAttribute("data-state")).toBe("known");
  });
});

describe("PassageText words as part of the text", () => {
  afterEach(() => getSelection()?.removeAllRanges());

  function renderWords() {
    const onSelect = vi.fn();
    render(<PassageText paragraphs={paragraphs} mode="learn" selectedTokenId={null} onSelect={onSelect} />);
    return { onSelect, word: screen.getByRole("button", { name: "Look up 駅" }) };
  }

  it("makes a word text the browser can select, still reachable by keyboard", async () => {
    const { onSelect, word } = renderWords();

    expect(word.tagName).toBe("SPAN");
    await userEvent.tab();
    expect(document.activeElement).toBe(word);
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("opens a word with Space without scrolling the page", () => {
    const { onSelect, word } = renderWords();

    const scrolls = fireEvent.keyDown(word, { key: " " });

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(scrolls).toBe(false);
  });

  it("leaves the selection alone when a drag ends on a word", () => {
    const { onSelect, word } = renderWords();
    getSelection()!.selectAllChildren(word);

    fireEvent.click(word);
    expect(onSelect).not.toHaveBeenCalled();

    getSelection()!.removeAllRanges();
    fireEvent.click(word);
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

  it("marks only the selected characters of text not split into words", () => {
    const { container } = render(
      <PassageText
        paragraphs={[{ id: "p0", plain: true, tokens: [{ id: "t0", segments: [{ base: "駅前の古本屋" }] }] }]}
        mode="learn"
        selectedTokenId={null}
        selection={{ paragraph: "p0", start: 3, end: 5 }}
        onSelect={() => {}}
      />,
    );
    expect(marked(container)).toEqual(["古本"]);
    expect(container.textContent).toBe("駅前の古本屋");
  });
});
