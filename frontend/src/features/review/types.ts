export type SourceKind = "youtube" | "netflix" | "web" | "epub";

export type CardSource = {
  kind: SourceKind;
  title: string;
  url: string;
  position: string | null;
};

export type CardState = "new" | "learning" | "review" | "relearning";

export type Queue = "new" | "learning" | "due";

export type QueueCounts = Record<Queue, number>;

export type Intervals = Record<"1" | "2" | "3" | "4", string>;

export type Flag = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type ReviewCard = {
  id: string;
  word: string;
  reading: string;
  gloss: string;
  sentence: string;
  source: CardSource;
  due: string;
  state: CardState;
  flag: Flag;
  intervals: Intervals;
};

export type CardEdit = Partial<{ reading: string; gloss: string; sentence: string; flag: Flag }>;

export type Rating = 1 | 2 | 3 | 4;

export type DeckInfo = { id: string; title: string; kind: SourceKind };

export type DeckSummary = DeckInfo & {
  counts: QueueCounts;
  total: number;
  nextDueAt: string | null;
};

export type DeckList = { decks: DeckSummary[] };

export type DeckOptions = { newPerDay: number; showTimer: boolean };

export type DeckClient = {
  decks: () => Promise<DeckList | "signed-out">;
  options: (deckId: string) => Promise<DeckOptions | "signed-out" | "missing">;
  saveOptions: (deckId: string, options: DeckOptions) => Promise<DeckOptions>;
};

export type DueCards = { cards: ReviewCard[]; nextDueAt: string | null; deck?: DeckInfo | null };

export type ReviewClient = {
  due: (deck?: string) => Promise<DueCards | "signed-out" | "missing">;
  review: (cardId: string, rating: Rating) => Promise<{ reviewId: string }>;
  undo: (reviewId: string) => Promise<"ok" | "not-undoable">;
  edit: (cardId: string, edit: CardEdit) => Promise<void>;
  remove: (cardId: string) => Promise<void>;
};

export type SessionStatus = "loading" | "signed-out" | "failed" | "missing" | "reviewing" | "waiting" | "done";

export type DeckListStatus = "loading" | "signed-out" | "failed" | "ready";
