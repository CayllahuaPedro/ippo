export type SourceKind = "youtube" | "netflix" | "web" | "epub";

export type CardSource = {
  kind: SourceKind;
  title: string;
  url: string;
  position: string | null;
};

export type ReviewCard = {
  id: string;
  word: string;
  reading: string;
  gloss: string;
  sentence: string;
  source: CardSource;
  due: string;
};

export type Rating = 1 | 2 | 3 | 4;

export type DueCards = { cards: ReviewCard[]; nextDueAt: string | null };

export type ReviewClient = {
  due: () => Promise<DueCards | "signed-out">;
  review: (cardId: string, rating: Rating) => Promise<void>;
};

export type SessionStatus = "loading" | "signed-out" | "failed" | "reviewing" | "waiting" | "done";
