import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { parseEpub } from "./epub";

const xhtml = (body: string) =>
  `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>x</title></head><body>${body}</body></html>`;

type Fixture = {
  opf?: string;
  files?: Record<string, string | Uint8Array>;
  container?: string | null;
};

const defaultOpf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>こころ</dc:title>
    <dc:creator>夏目 漱石</dc:creator>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="cover-img" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>
    <item id="cover" href="text/cover.xhtml" media-type="application/xhtml+xml"/>
    <item id="c1" href="text/ch%201.xhtml" media-type="application/xhtml+xml"/>
    <item id="c2" href="text/ch2.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="cover"/>
    <itemref idref="c1"/>
    <itemref idref="c2"/>
  </spine>
</package>`;

const defaultFiles: Record<string, string | Uint8Array> = {
  "OEBPS/nav.xhtml": xhtml(
    '<nav epub:type="toc"><ol><li><a href="text/ch%201.xhtml">上　先生と私</a></li><li><a href="text/ch2.xhtml#s1">中　両親と私</a></li></ol></nav>',
  ),
  "OEBPS/images/cover.jpg": new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
  "OEBPS/text/cover.xhtml": xhtml('<div><img src="../images/cover.jpg"/></div>'),
  "OEBPS/text/ch 1.xhtml": xhtml("<h1>一</h1><p>私はその人を常に<ruby>先生<rt>せんせい</rt></ruby>と呼んでいた。</p>"),
  "OEBPS/text/ch2.xhtml": xhtml("<p>二つ目の章。</p>"),
};

const container = (path: string) =>
  `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="${path}" media-type="application/oebps-package+xml"/></rootfiles></container>`;

async function buildEpub({ opf = defaultOpf, files = defaultFiles, container: c }: Fixture = {}) {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip");
  if (c !== null) zip.file("META-INF/container.xml", c ?? container("OEBPS/content.opf"));
  zip.file("OEBPS/content.opf", opf);
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return zip.generateAsync({ type: "uint8array" });
}

describe("parseEpub", () => {
  it("reads the title and author from the package metadata", async () => {
    const book = await parseEpub(await buildEpub());
    expect(book.title).toBe("こころ");
    expect(book.author).toBe("夏目 漱石");
    expect(book.format).toBe("epub");
  });

  it("follows the spine and skips documents without text", async () => {
    const book = await parseEpub(await buildEpub());
    expect(book.chapters.map((c) => c.paragraphs)).toEqual([
      ["一", "私はその人を常に先生と呼んでいた。"],
      ["二つ目の章。"],
    ]);
  });

  it("names chapters from the navigation document", async () => {
    const book = await parseEpub(await buildEpub());
    expect(book.chapters.map((c) => c.title)).toEqual(["上　先生と私", "中　両親と私"]);
  });

  it("falls back to the NCX table of contents, then to numbered chapters", async () => {
    const opf = defaultOpf
      .replace('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>', '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>')
      .replace("<spine>", '<spine toc="ncx">');
    const files = {
      ...defaultFiles,
      "OEBPS/toc.ncx": `<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"><navMap><navPoint><navLabel><text>第一部</text></navLabel><content src="text/ch%201.xhtml"/></navPoint></navMap></ncx>`,
    };
    const book = await parseEpub(await buildEpub({ opf, files }));
    expect(book.chapters.map((c) => c.title)).toEqual(["第一部", "Chapter 2"]);
  });

  it("collects the ruby readings of every chapter as the book's names", async () => {
    const files = {
      ...defaultFiles,
      "OEBPS/text/ch2.xhtml": xhtml("<p><ruby>斧乃木<rt>おののぎ</rt></ruby><ruby>余接<rt>よつぎ</rt></ruby>は言った。</p>"),
    };
    const book = await parseEpub(await buildEpub({ files }));
    expect(book.names).toEqual({ 先生: "せんせい", 斧乃木: "おののぎ", 余接: "よつぎ" });
  });

  it("extracts the cover image", async () => {
    const book = await parseEpub(await buildEpub());
    expect(book.cover?.type).toBe("image/jpeg");
    expect(book.cover?.size).toBe(4);
  });

  it("finds an EPUB 2 cover through the cover meta", async () => {
    const opf = defaultOpf
      .replace(' properties="cover-image"', "")
      .replace("</metadata>", '<meta name="cover" content="cover-img"/></metadata>');
    const book = await parseEpub(await buildEpub({ opf }));
    expect(book.cover?.type).toBe("image/jpeg");
  });

  it("has no cover when the package names none", async () => {
    const opf = defaultOpf.replace(' properties="cover-image"', "");
    expect((await parseEpub(await buildEpub({ opf }))).cover).toBeNull();
  });

  it("uses null for a missing author and a fallback title", async () => {
    const opf = defaultOpf.replace("<dc:creator>夏目 漱石</dc:creator>", "").replace("<dc:title>こころ</dc:title>", "");
    const book = await parseEpub(await buildEpub({ opf }), "kokoro.epub");
    expect(book.author).toBeNull();
    expect(book.title).toBe("kokoro");
  });

  it("reads chapters that are not well-formed XHTML", async () => {
    const files = { ...defaultFiles, "OEBPS/text/ch2.xhtml": "<html><body><p>閉じていない<br>段落</body></html>" };
    const book = await parseEpub(await buildEpub({ files }));
    expect(book.chapters[1].paragraphs).toEqual(["閉じていない", "段落"]);
  });

  it("rejects an archive that is not an EPUB", async () => {
    await expect(parseEpub(await buildEpub({ container: null }))).rejects.toThrow(/not an EPUB/i);
  });

  it("rejects an EPUB without any readable text", async () => {
    const files = { ...defaultFiles, "OEBPS/text/ch 1.xhtml": xhtml(""), "OEBPS/text/ch2.xhtml": xhtml("") };
    await expect(parseEpub(await buildEpub({ files }))).rejects.toThrow(/no readable text/i);
  });
});
