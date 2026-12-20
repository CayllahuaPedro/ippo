import JSZip from "jszip";
import type { ParsedBook, ParsedChapter } from "../types";
import type { BookNames } from "ippo-extension/core/properNames";
import { extractParagraphs, extractRubyReadings } from "./xhtml-text";

type ManifestItem = { id: string; path: string; mediaType: string; properties: string[] };

const byTag = (root: Document | Element, name: string) =>
  Array.from(root.getElementsByTagNameNS("*", name));

const firstText = (root: Document | Element, name: string) =>
  byTag(root, name)
    .map((el) => el.textContent?.trim() ?? "")
    .find(Boolean) ?? null;

const dirOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);

export function resolvePath(base: string, href: string): string {
  const target = decodeURIComponent(href.split("#")[0]);
  const parts = (target.startsWith("/") ? target.slice(1) : dirOf(base) + target).split("/");
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === "..") resolved.pop();
    else if (part !== "." && part !== "") resolved.push(part);
  }
  return resolved.join("/");
}

function parseXml(source: string): Document {
  return new DOMParser().parseFromString(source, "application/xml");
}

function parseXhtml(source: string): Document {
  const doc = new DOMParser().parseFromString(source, "application/xhtml+xml");
  return doc.getElementsByTagName("parsererror").length > 0
    ? new DOMParser().parseFromString(source, "text/html")
    : doc;
}

async function readText(zip: JSZip, path: string): Promise<string | null> {
  const entry = zip.file(path);
  return entry ? entry.async("string") : null;
}

function readManifest(opf: Document, opfPath: string): Map<string, ManifestItem> {
  return new Map(
    byTag(opf, "item").map((el) => {
      const item: ManifestItem = {
        id: el.getAttribute("id") ?? "",
        path: resolvePath(opfPath, el.getAttribute("href") ?? ""),
        mediaType: el.getAttribute("media-type") ?? "",
        properties: (el.getAttribute("properties") ?? "").split(/\s+/).filter(Boolean),
      };
      return [item.id, item];
    }),
  );
}

function coverItem(opf: Document, manifest: Map<string, ManifestItem>): ManifestItem | null {
  const items = [...manifest.values()];
  const declared = items.find((item) => item.properties.includes("cover-image"));
  if (declared) return declared;
  const meta = byTag(opf, "meta").find((el) => el.getAttribute("name") === "cover");
  const id = meta?.getAttribute("content");
  const item = id ? manifest.get(id) : undefined;
  return item && item.mediaType.startsWith("image/") ? item : null;
}

async function readCover(zip: JSZip, item: ManifestItem | null): Promise<Blob | null> {
  const entry = item ? zip.file(item.path) : null;
  if (!item || !entry) return null;
  return new Blob([await entry.async("arraybuffer")], { type: item.mediaType });
}

async function tableOfContents(
  zip: JSZip,
  opf: Document,
  manifest: Map<string, ManifestItem>,
): Promise<Map<string, string>> {
  const titles = new Map<string, string>();
  const add = (base: string, href: string | null, title: string | null | undefined) => {
    const label = title?.replace(/[ \t\n\r\f]+/g, " ").trim();
    if (!href || !label) return;
    const path = resolvePath(base, href);
    if (!titles.has(path)) titles.set(path, label);
  };

  const nav = [...manifest.values()].find((item) => item.properties.includes("nav"));
  const navSource = nav ? await readText(zip, nav.path) : null;
  if (nav && navSource) {
    const doc = parseXhtml(navSource);
    const toc =
      byTag(doc, "nav").find((el) => el.getAttribute("epub:type") === "toc" || el.getAttributeNS("http://www.idpf.org/2007/ops", "type") === "toc") ??
      byTag(doc, "nav")[0];
    for (const link of toc ? byTag(toc, "a") : []) add(nav.path, link.getAttribute("href"), link.textContent);
    if (titles.size > 0) return titles;
  }

  const ncxId = byTag(opf, "spine")[0]?.getAttribute("toc");
  const ncx = (ncxId && manifest.get(ncxId)) || [...manifest.values()].find((item) => item.mediaType === "application/x-dtbncx+xml");
  const ncxSource = ncx ? await readText(zip, ncx.path) : null;
  if (ncx && ncxSource) {
    for (const point of byTag(parseXml(ncxSource), "navPoint")) {
      add(ncx.path, byTag(point, "content")[0]?.getAttribute("src") ?? null, firstText(point, "text"));
    }
  }
  return titles;
}

const baseName = (fileName: string) => fileName.replace(/\.[^.]+$/, "");

export async function parseEpub(data: ArrayBuffer | Uint8Array, fileName = "Untitled"): Promise<ParsedBook> {
  const zip = await JSZip.loadAsync(data);
  const containerSource = await readText(zip, "META-INF/container.xml");
  const opfPath = containerSource
    ? byTag(parseXml(containerSource), "rootfile")[0]?.getAttribute("full-path")
    : null;
  const opfSource = opfPath ? await readText(zip, opfPath) : null;
  if (!opfPath || !opfSource) throw new Error("This file is not an EPUB");

  const opf = parseXml(opfSource);
  const manifest = readManifest(opf, opfPath);
  const toc = await tableOfContents(zip, opf, manifest);

  const chapters: ParsedChapter[] = [];
  const names: BookNames = {};
  for (const ref of byTag(opf, "itemref")) {
    const item = manifest.get(ref.getAttribute("idref") ?? "");
    if (!item || !/html/.test(item.mediaType)) continue;
    const source = await readText(zip, item.path);
    const doc = source ? parseXhtml(source) : null;
    if (doc) for (const [base, reading] of Object.entries(extractRubyReadings(doc))) names[base] ??= reading;
    const paragraphs = doc ? extractParagraphs(doc) : [];
    if (paragraphs.length === 0) continue;
    chapters.push({ title: toc.get(item.path) ?? `Chapter ${chapters.length + 1}`, paragraphs });
  }
  if (chapters.length === 0) throw new Error("This EPUB has no readable text");

  return {
    title: firstText(opf, "title") ?? baseName(fileName),
    author: firstText(opf, "creator"),
    format: "epub",
    cover: await readCover(zip, coverItem(opf, manifest)),
    names,
    chapters,
  };
}
