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

type CardState = "new" | "learning" | "review" | "relearning";
type Queue = "new" | "learning" | "due";

const QUEUE_OF: Record<CardState, Queue> = {
  new: "new",
  learning: "learning",
  relearning: "learning",
  review: "due",
};

export type DeckCard = {
  kind: SourceKind;
  title: string;
  url: string;
  createdAt: Date;
  due: Date;
  state: CardState;
};

export type Deck = {
  id: string;
  title: string;
  kind: SourceKind;
  counts: Record<Queue, number>;
  total: number;
  nextDueAt: string | null;
};

export const deckIdOfCard = (card: { kind: SourceKind; url: string }) => deckIdOf(deckKeyOf(card));

export function decksOf(
  cards: readonly DeckCard[],
  at: Date,
  newAllowance: (deckId: string) => number = () => Infinity,
): Deck[] {
  const groups = new Map<string, { deck: Deck; latest: DeckCard; next: number }>();
  for (const card of cards) {
    const id = deckIdOfCard(card);
    const group = groups.get(id) ?? {
      deck: { id, title: "", kind: card.kind, counts: { new: 0, learning: 0, due: 0 }, total: 0, nextDueAt: null },
      latest: card,
      next: Infinity,
    };
    group.deck.total += 1;
    if (card.createdAt > group.latest.createdAt) group.latest = card;
    if (card.due <= at) group.deck.counts[QUEUE_OF[card.state]] += 1;
    else group.next = Math.min(group.next, card.due.getTime());
    groups.set(id, group);
  }
  const hasDue = (deck: Deck) => deck.counts.new + deck.counts.learning + deck.counts.due > 0;
  return [...groups.values()]
    .map(({ deck, latest, next }) => ({
      ...deck,
      counts: { ...deck.counts, new: Math.min(deck.counts.new, newAllowance(deck.id)) },
      title: deckTitleOf(latest),
      kind: latest.kind,
      nextDueAt: Number.isFinite(next) ? new Date(next).toISOString() : null,
      latest: latest.createdAt.getTime(),
    }))
    .sort((a, b) => Number(hasDue(b)) - Number(hasDue(a)) || b.latest - a.latest)
    .map(({ latest: _, ...deck }) => deck);
}
