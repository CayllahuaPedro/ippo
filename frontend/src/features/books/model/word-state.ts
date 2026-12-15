import type { WordState } from "@/features/reader";

export type WordSets = {
  known: ReadonlySet<string>;
  deck: ReadonlySet<string>;
};

export type MarkedState = Exclude<WordState, "selected">;

export function wordState(itemId: string, known: ReadonlySet<string>, deck: ReadonlySet<string>): MarkedState {
  if (deck.has(itemId)) return "learning";
  return known.has(itemId) ? "known" : "unknown";
}
