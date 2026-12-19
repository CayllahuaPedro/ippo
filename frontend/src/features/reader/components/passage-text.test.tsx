import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
