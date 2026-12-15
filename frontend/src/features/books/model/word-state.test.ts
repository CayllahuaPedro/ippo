import { describe, expect, it } from "vitest";
import { wordState } from "./word-state";

describe("wordState", () => {
  const known = new Set(["jmdict:1"]);
  const deck = new Set(["jmdict:2"]);

  it("treats a word neither known nor in the deck as unknown", () => {
    expect(wordState("jmdict:3", known, deck)).toBe("unknown");
  });

  it("marks a word the learner knows as known", () => {
    expect(wordState("jmdict:1", known, deck)).toBe("known");
  });

  it("marks a word in the deck as learning", () => {
    expect(wordState("jmdict:2", known, deck)).toBe("learning");
  });

  it("lets the deck win over the known set", () => {
    expect(wordState("jmdict:1", known, new Set(["jmdict:1"]))).toBe("learning");
  });
});
