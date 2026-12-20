import { describe, expect, it } from "vitest";
import { extractParagraphs, extractRubyReadings } from "./xhtml-text";

const parse = (body: string) =>
  new DOMParser().parseFromString(
    `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body>${body}</body></html>`,
    "application/xhtml+xml",
  );

describe("extractParagraphs", () => {
  it("returns one entry per block of text", () => {
    const doc = parse("<h1>第一章</h1><p>朝が来た。</p><p>猫が鳴いた。</p>");
    expect(extractParagraphs(doc)).toEqual(["第一章", "朝が来た。", "猫が鳴いた。"]);
  });

  it("keeps ruby base text and drops the reading", () => {
    const doc = parse("<p><ruby>漢字<rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby>を読む。</p>");
    expect(extractParagraphs(doc)).toEqual(["漢字を読む。"]);
  });

  it("handles ruby split into rb elements", () => {
    const doc = parse("<p><ruby><rb>東</rb><rt>ひがし</rt><rb>京</rb><rt>きょう</rt></ruby>へ</p>");
    expect(extractParagraphs(doc)).toEqual(["東京へ"]);
  });

  it("descends into wrapping divs and skips empty blocks", () => {
    const doc = parse('<div class="main"><div><p>一</p><p>　</p></div><p><img src="a.png"/></p><div>二</div></div>');
    expect(extractParagraphs(doc)).toEqual(["一", "二"]);
  });

  it("splits a block on line breaks", () => {
    const doc = parse("<p>一行目<br/>二行目</p>");
    expect(extractParagraphs(doc)).toEqual(["一行目", "二行目"]);
  });

  it("drops whitespace that markup puts between Japanese characters", () => {
    const doc = parse("<p>\n  雨が\n  降る。\n</p><p>Tokyo  \n Story</p>");
    expect(extractParagraphs(doc)).toEqual(["雨が降る。", "Tokyo Story"]);
  });

  it("keeps full-width spaces inside a paragraph", () => {
    const doc = parse("<p>　上　先生と私</p>");
    expect(extractParagraphs(doc)).toEqual(["上　先生と私"]);
  });

  it("ignores scripts and styles", () => {
    const doc = parse("<style>p{}</style><p>本文</p><script>x()</script>");
    expect(extractParagraphs(doc)).toEqual(["本文"]);
  });
});

describe("extractRubyReadings", () => {
  it("pairs each ruby base with its reading in hiragana", () => {
    const doc = parse(
      "<p><ruby>斧乃木<rp>(</rp><rt>おののぎ</rt><rp>)</rp></ruby><ruby>余接<rt>ヨツギ</rt></ruby>は言った。</p>",
    );
    expect(extractRubyReadings(doc)).toEqual({ 斧乃木: "おののぎ", 余接: "よつぎ" });
  });

  it("joins rb and rt pairs inside one ruby element", () => {
    const doc = parse("<p><ruby><rb>余</rb><rt>よ</rt><rb>接</rb><rt>つぎ</rt></ruby></p>");
    expect(extractRubyReadings(doc)).toEqual({ 余接: "よつぎ" });
  });

  it("keeps the first reading of a base", () => {
    const doc = parse("<p><ruby>余接<rt>よつぎ</rt></ruby></p><p><ruby>余接<rt>よせつ</rt></ruby></p>");
    expect(extractRubyReadings(doc)).toEqual({ 余接: "よつぎ" });
  });

  it("skips bases without kanji and readings that are not kana", () => {
    const doc = parse(
      "<p><ruby>ねこ<rt>ネコ</rt></ruby><ruby>彼女<rt>ヒロイン</rt></ruby><ruby>本気<rt>マジ</rt></ruby><ruby>漢字<rt>kanji</rt></ruby><ruby>空<rt></rt></ruby></p>",
    );
    expect(extractRubyReadings(doc)).toEqual({ 彼女: "ひろいん", 本気: "まじ" });
  });
});
