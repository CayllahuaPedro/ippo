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
