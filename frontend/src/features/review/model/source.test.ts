import { describe, expect, it } from "vitest";
import type { CardSource } from "../types";
import { sourceHref, sourceLabel } from "./source";

const video: CardSource = {
  kind: "youtube",
  title: "Cats of Tokyo",
  url: "https://www.youtube.com/watch?v=abc",
  position: "83",
};

describe("sourceHref", () => {
  it("jumps a video to the moment the word was mined", () => {
    expect(sourceHref(video)).toBe("https://www.youtube.com/watch?v=abc&t=83s");
  });

  it("keeps the URL as it is without a timestamp or for other sources", () => {
    expect(sourceHref({ ...video, position: null })).toBe("https://www.youtube.com/watch?v=abc");
    expect(sourceHref({ ...video, kind: "web", url: "https://news.test/a", position: "12" })).toBe(
      "https://news.test/a",
    );
  });
});

describe("sourceLabel", () => {
  it("names the kind and the timestamp as minutes and seconds", () => {
    expect(sourceLabel(video)).toBe("YouTube · 1:23");
    expect(sourceLabel({ ...video, position: "3725" })).toBe("YouTube · 1:02:05");
  });

  it("names a web page by its kind only", () => {
    expect(sourceLabel({ ...video, kind: "web", position: null })).toBe("Web");
  });
});
