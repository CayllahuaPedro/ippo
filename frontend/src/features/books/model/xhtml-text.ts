import { hasKanji, katakanaToHiragana } from "ippo-extension/core/kana";
import type { BookNames } from "ippo-extension/core/properNames";

const SKIPPED = new Set(["script", "style", "head", "rt", "rp", "title"]);
const BLOCKS = new Set([
  "address", "article", "aside", "blockquote", "body", "dd", "div", "dl", "dt",
  "figcaption", "figure", "footer", "h1", "h2", "h3", "h4", "h5", "h6", "header",
  "hr", "li", "main", "nav", "ol", "p", "pre", "section", "table", "td", "th", "tr", "ul",
]);
const JAPANESE = "\\u3000-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef";
const SPACE_BETWEEN_JAPANESE = new RegExp(`(?<=[${JAPANESE}]) (?=[${JAPANESE}])`, "g");

function normalize(text: string): string {
  return text.replace(/[ \t\n\r\f]+/g, " ").trim().replace(SPACE_BETWEEN_JAPANESE, "");
}

const nameOf = (element: Element) => element.localName.toLowerCase();

export function extractParagraphs(doc: Document): string[] {
  const paragraphs: string[] = [];
  let line = "";

  const flush = () => {
    const text = normalize(line);
    if (text) paragraphs.push(text);
    line = "";
  };

  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
        line += child.textContent ?? "";
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const name = nameOf(child as Element);
      if (SKIPPED.has(name)) continue;
      if (name === "br") {
        flush();
      } else if (BLOCKS.has(name)) {
        flush();
        walk(child);
        flush();
      } else {
        walk(child);
      }
    }
  };

  walk(doc.body ?? doc.documentElement);
  flush();
  return paragraphs;
}

const KANA_ONLY = /^[ぁ-ゖァ-ヺー]+$/;

function readRuby(ruby: Element): [string, string] {
  let base = "";
  let reading = "";
  for (const child of Array.from(ruby.childNodes)) {
    if (child.nodeType !== Node.ELEMENT_NODE) base += child.textContent ?? "";
    else if (nameOf(child as Element) === "rt") reading += child.textContent ?? "";
    else if (nameOf(child as Element) !== "rp") base += child.textContent ?? "";
  }
  return [normalize(base), normalize(reading)];
}

/** Each ruby base with kanji, paired with its kana reading in hiragana; the first reading of a base wins. */
export function extractRubyReadings(doc: Document): BookNames {
  const names: BookNames = {};
  for (const ruby of Array.from(doc.getElementsByTagNameNS("*", "ruby"))) {
    const [base, reading] = readRuby(ruby);
    if (hasKanji(base) && KANA_ONLY.test(reading) && !Object.hasOwn(names, base)) {
      names[base] = katakanaToHiragana(reading);
    }
  }
  return names;
}
