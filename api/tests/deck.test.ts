import { describe, expect, it } from "bun:test";
import { deckIdOf, deckKeyOf, deckTitleOf } from "../src/deck";

describe("deckKeyOf", () => {
  it.each([
    ["a watch URL", "https://www.youtube.com/watch?v=abc123"],
    ["a watch URL with a start time", "https://www.youtube.com/watch?v=abc123&t=83s"],
    ["a watch URL with the time first", "https://youtube.com/watch?t=12&v=abc123"],
    ["a short link", "https://youtu.be/abc123?t=40"],
    ["a mobile link", "https://m.youtube.com/watch?v=abc123"],
  ])("keys a YouTube video by its id from %s", (_, url) => {
    expect(deckKeyOf({ kind: "youtube", url })).toBe("youtube:abc123");
  });

  it("keys a Netflix title by the id in its URL", () => {
    expect(deckKeyOf({ kind: "netflix", url: "https://www.netflix.com/watch/81234567?trackId=1" })).toBe(
      "netflix:81234567",
    );
  });

  it("keys every card from one book to the same deck", () => {
    const one = deckKeyOf({ kind: "epub", url: "https://ippo.app/reader/book-1" });
    const again = deckKeyOf({ kind: "epub", url: "https://ippo.app/reader/book-1#chapter-3" });
    const other = deckKeyOf({ kind: "epub", url: "https://ippo.app/reader/book-2" });

    expect(one).toBe(again);
    expect(one).not.toBe(other);
  });

  it("keys a web page by its origin and path, ignoring query and fragment", () => {
    expect(deckKeyOf({ kind: "web", url: "https://news.example.jp/a/1?ref=top#p2" })).toBe(
      "web:https://news.example.jp/a/1",
    );
    expect(deckKeyOf({ kind: "web", url: "https://news.example.jp/a/1/" })).toBe(
      "web:https://news.example.jp/a/1",
    );
  });

  it("falls back to the page rule when a video URL has no recognisable id", () => {
    expect(deckKeyOf({ kind: "youtube", url: "https://www.youtube.com/feed/history" })).toBe(
      "youtube:https://www.youtube.com/feed/history",
    );
  });
});

describe("deckIdOf", () => {
  it("is stable, URL-safe and short", () => {
    const id = deckIdOf("youtube:abc123");

    expect(id).toBe(deckIdOf("youtube:abc123"));
    expect(id).not.toBe(deckIdOf("youtube:abc124"));
    expect(id).toMatch(/^[A-Za-z0-9_-]{16}$/);
  });
});

describe("deckTitleOf", () => {
  it("uses the source title", () => {
    expect(deckTitleOf({ title: " 猫の一日 ", url: "https://youtu.be/x" })).toBe("猫の一日");
  });

  it("falls back to the host and path when the title is empty", () => {
    expect(deckTitleOf({ title: "", url: "https://news.example.jp/a/1?x=1" })).toBe("news.example.jp/a/1");
    expect(deckTitleOf({ title: "", url: "https://news.example.jp/" })).toBe("news.example.jp");
  });
});
