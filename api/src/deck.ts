import { createHash } from "node:crypto";

type SourceKind = "youtube" | "netflix" | "web" | "epub";

const YOUTUBE_PATH_ID = /^\/(?:shorts|embed|live)\/([\w-]+)/;
const NETFLIX_ID = /^\/(?:watch|title)\/(\d+)/;

const parse = (url: string) => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};

const pageOf = (url: URL) => `${url.origin}${url.pathname.replace(/\/+$/, "")}`;

function youtubeId(url: URL): string | null {
  if (url.hostname === "youtu.be") return url.pathname.slice(1).split("/")[0] || null;
  return url.searchParams.get("v") ?? url.pathname.match(YOUTUBE_PATH_ID)?.[1] ?? null;
}

const netflixId = (url: URL) => url.pathname.match(NETFLIX_ID)?.[1] ?? null;

export function deckKeyOf({ kind, url }: { kind: SourceKind; url: string }): string {
  const parsed = parse(url);
  if (!parsed) return `${kind}:${url}`;
  const id = kind === "youtube" ? youtubeId(parsed) : kind === "netflix" ? netflixId(parsed) : null;
  return `${kind}:${id ?? pageOf(parsed)}`;
}

export const deckIdOf = (key: string) => createHash("sha256").update(key).digest("base64url").slice(0, 16);

export function deckTitleOf({ title, url }: { title: string; url: string }): string {
  const trimmed = title.trim();
  if (trimmed) return trimmed;
  const parsed = parse(url);
  return parsed ? `${parsed.host}${parsed.pathname.replace(/\/+$/, "")}` : url;
}
