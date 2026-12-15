import { describe, expect, it } from "vitest";
import { importableFile, parseBookFile } from "./import-book";

const file = (name: string, content: string, type = "") => new File([content], name, { type });

describe("importableFile", () => {
  it("accepts EPUB and plain text by extension or type", () => {
    expect(importableFile(file("a.epub", ""))).toBe(true);
    expect(importableFile(file("a.TXT", ""))).toBe(true);
    expect(importableFile(file("a", "", "application/epub+zip"))).toBe(true);
    expect(importableFile(file("a.pdf", "", "application/pdf"))).toBe(false);
  });
});

describe("parseBookFile", () => {
  it("parses a text file", async () => {
    const book = await parseBookFile(file("story.txt", "本文。"));
    expect(book.format).toBe("txt");
    expect(book.chapters[0].paragraphs).toEqual(["本文。"]);
  });

  it("refuses formats it cannot read", async () => {
    await expect(parseBookFile(file("a.pdf", "x"))).rejects.toThrow(/EPUB or TXT/);
  });
});
