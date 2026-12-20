import type { ParsedBook, ParsedChapter } from "../types";

const SECTION_TARGET = 3000;
const SECTION_MAX = 6000;
const TITLE_MAX = 30;
const AOZORA_RULE = /^-{10,}$/;
const AOZORA_COLOPHON = /^底本[：:]/;

export function decodeText(bytes: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("shift_jis").decode(bytes);
  }
  return text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
}

export function stripAozoraMarkup(text: string): string {
  return text.replace(/《[^》]*》/g, "").replace(/［＃[^］]*］/g, "").replace(/｜/g, "");
}

const charCount = (paragraphs: string[]) => paragraphs.reduce((sum, p) => sum + p.length, 0);

function blocksOf(text: string): string[][] {
  const blocks: string[][] = [[]];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line) blocks[blocks.length - 1].push(line);
    else if (blocks[blocks.length - 1].length > 0) blocks.push([]);
  }
  return blocks.filter((block) => block.length > 0);
}

function sectionTitle(paragraphs: string[], index: number): string {
  const first = paragraphs[0];
  const isHeading = paragraphs.length > 1 && first.length <= TITLE_MAX && !/[。！？」]$/.test(first);
  return isHeading ? first : `Section ${index + 1}`;
}

export function splitSections(text: string): ParsedChapter[] {
  const groups: string[][] = [];
  let current: string[] = [];
  const close = () => {
    if (current.length > 0) groups.push(current);
    current = [];
  };

  for (const block of blocksOf(text)) {
    if (charCount(current) >= SECTION_TARGET) close();
    for (const paragraph of block) {
      if (current.length > 0 && charCount(current) + paragraph.length > SECTION_MAX) close();
      current.push(paragraph);
    }
  }
  close();

  return groups.map((paragraphs, index) => ({ title: sectionTitle(paragraphs, index), paragraphs }));
}

type AozoraParts = { title: string; author: string | null; body: string };

function splitAozora(text: string): AozoraParts | null {
  const lines = text.split("\n");
  const ruleIndexes = lines.flatMap((line, index) => (AOZORA_RULE.test(line.trim()) ? [index] : []));
  if (ruleIndexes.length < 2 || !lines.slice(ruleIndexes[0], ruleIndexes[1]).some((l) => l.includes("記号について"))) {
    return null;
  }
  const header = lines.slice(0, ruleIndexes[0]).map((l) => l.trim()).filter(Boolean);
  const body = lines.slice(ruleIndexes[1] + 1);
  const colophon = body.findIndex((line) => AOZORA_COLOPHON.test(line.trim()));
  return {
    title: header[0] ?? "",
    author: header[1] ?? null,
    body: (colophon === -1 ? body : body.slice(0, colophon)).join("\n"),
  };
}

export function parseTxt(bytes: Uint8Array, fileName: string): ParsedBook {
  const text = decodeText(bytes);
  const aozora = splitAozora(text);
  const chapters = splitSections(stripAozoraMarkup(aozora?.body ?? text));
  if (chapters.length === 0) throw new Error("This file has no readable text");

  return {
    title: aozora?.title || fileName.replace(/\.[^.]+$/, ""),
    author: aozora?.author ?? null,
    format: "txt",
    cover: null,
    names: {},
    chapters,
  };
}
