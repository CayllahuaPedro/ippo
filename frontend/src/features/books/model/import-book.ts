import type { ParsedBook } from "../types";
import { parseEpub } from "./epub";
import { parseTxt } from "./txt";

export const ACCEPTED_FILES = ".epub,.txt,application/epub+zip,text/plain";

const isEpub = (file: File) => /\.epub$/i.test(file.name) || file.type === "application/epub+zip";
const isTxt = (file: File) => /\.txt$/i.test(file.name) || file.type === "text/plain";

export function importableFile(file: File): boolean {
  return isEpub(file) || isTxt(file);
}

async function bytesOf(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

export async function parseBookFile(file: File): Promise<ParsedBook> {
  if (isEpub(file)) return parseEpub(await bytesOf(file), file.name);
  if (isTxt(file)) return parseTxt(await bytesOf(file), file.name);
  throw new Error("Ippo reads EPUB or TXT books");
}
