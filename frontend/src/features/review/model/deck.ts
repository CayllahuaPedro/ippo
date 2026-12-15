import type { DeckSummary } from "../types";

export const ALL_DECKS = "all";

const JAPANESE = /[぀-ヿ㐀-䶿一-鿿]/;

export const deckHref = (id: string) => `/review/${id}`;

export const studyHref = (id: string) => `${deckHref(id)}/study`;

export const deckFilter = (segment: string) => (segment === ALL_DECKS ? undefined : segment);

const dueCount = ({ counts }: DeckSummary) => counts.new + counts.learning + counts.due;

export const anythingDue = (decks: readonly DeckSummary[]) => decks.some((deck) => dueCount(deck) > 0);

export const cardTotal = (decks: readonly DeckSummary[]) => decks.reduce((sum, deck) => sum + deck.total, 0);

export const isJapanese = (text: string) => JAPANESE.test(text);
