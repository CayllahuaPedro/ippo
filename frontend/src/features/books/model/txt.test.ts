import { describe, expect, it } from "vitest";
import { decodeText, parseTxt, splitSections, stripAozoraMarkup } from "./txt";

const utf8 = (text: string) => new TextEncoder().encode(text);

describe("decodeText", () => {
  it("decodes UTF-8 and drops the byte order mark", () => {
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8("猫")]))).toBe("猫");
  });

  it("falls back to Shift_JIS when the bytes are not UTF-8", () => {
    expect(decodeText(new Uint8Array([0x82, 0xb1, 0x82, 0xf1, 0x82, 0xc9, 0x82, 0xbf, 0x82, 0xcd]))).toBe("こんにちは");
  });

  it("normalises Windows line endings", () => {
    expect(decodeText(utf8("一\r\n二\r三"))).toBe("一\n二\n三");
  });
});

describe("stripAozoraMarkup", () => {
  it("drops ruby readings, ruby start marks and editor notes", () => {
    expect(stripAozoraMarkup("｜青空文庫《あおぞらぶんこ》の猫《ねこ》［＃「猫」に傍点］だ")).toBe("青空文庫の猫だ");
  });
});

describe("splitSections", () => {
  it("keeps one paragraph per line", () => {
    const [section] = splitSections("一行目。\n　二行目。\n");
    expect(section.paragraphs).toEqual(["一行目。", "二行目。"]);
  });

  it("starts a new section at a blank line once the current one is long enough", () => {
    const long = "あ".repeat(1500) + "。";
    const sections = splitSections(`${long}\n${long}\n\n${long}\n\n短い。`);
    expect(sections.map((s) => s.paragraphs.length)).toEqual([2, 2]);
  });

  it("splits a very long block by size", () => {
    const line = "い".repeat(999) + "。";
    const sections = splitSections(Array.from({ length: 13 }, () => line).join("\n"));
    expect(sections.length).toBeGreaterThan(1);
    expect(sections.every((s) => s.paragraphs.join("").length <= 6000)).toBe(true);
  });

  it("uses a short opening line as the section title", () => {
    const [first, second] = splitSections(`第一章\n${"う".repeat(3000)}。\n\n\n第二章\n本文。`);
    expect(first.title).toBe("第一章");
    expect(second.title).toBe("第二章");
  });

  it("numbers sections that open with prose", () => {
    expect(splitSections("吾輩は猫である。名前はまだ無い。")[0].title).toBe("Section 1");
  });
});

describe("parseTxt", () => {
  it("names the book after the file", () => {
    const book = parseTxt(utf8("本文。"), "my-story.txt");
    expect(book).toMatchObject({ title: "my-story", author: null, format: "txt", cover: null, names: {} });
  });

  it("reads title and author from an Aozora Bunko header and drops the notes", () => {
    const source = [
      "羅生門",
      "芥川龍之介",
      "",
      "-------------------------------------------------------",
      "【テキスト中に現れる記号について】",
      "《》：ルビ",
      "-------------------------------------------------------",
      "",
      "　ある日の暮方の事である。一人の下人《げにん》が、",
      "",
      "底本：「芥川龍之介全集1」ちくま文庫",
    ].join("\n");
    const book = parseTxt(utf8(source), "rashomon.txt");
    expect(book.title).toBe("羅生門");
    expect(book.author).toBe("芥川龍之介");
    expect(book.chapters.flatMap((c) => c.paragraphs)).toEqual(["ある日の暮方の事である。一人の下人が、"]);
  });

  it("rejects a file without text", () => {
    expect(() => parseTxt(utf8("\n \n"), "empty.txt")).toThrow(/no readable text/i);
  });
});
