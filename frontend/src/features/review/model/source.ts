import type { CardSource, SourceKind } from "../types";

const KIND_LABELS: Record<SourceKind, string> = {
  youtube: "YouTube",
  netflix: "Netflix",
  web: "Web",
  epub: "Book",
};

const TIMED: ReadonlySet<SourceKind> = new Set(["youtube", "netflix"]);

const seconds = (source: CardSource) =>
  TIMED.has(source.kind) && source.position && /^\d+$/.test(source.position)
    ? Number(source.position)
    : null;

const pad = (n: number) => String(n).padStart(2, "0");

function timestamp(total: number): string {
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`;
}

export function sourceHref(source: CardSource): string {
  const at = seconds(source);
  if (at === null || source.kind !== "youtube") return source.url;
  const url = new URL(source.url);
  url.searchParams.set("t", `${at}s`);
  return url.toString();
}

export function sourceLabel(source: CardSource): string {
  const at = seconds(source);
  const kind = KIND_LABELS[source.kind];
  return at === null ? kind : `${kind} · ${timestamp(at)}`;
}
