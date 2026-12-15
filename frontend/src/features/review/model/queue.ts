import type { CardState, Queue, QueueCounts } from "../types";

const QUEUE_OF: Record<CardState, Queue> = {
  new: "new",
  learning: "learning",
  relearning: "learning",
  review: "due",
};

export const queueOf = (card: { state: CardState }): Queue => QUEUE_OF[card.state];

export function queueCounts(cards: readonly { state: CardState }[]): QueueCounts {
  const counts: QueueCounts = { new: 0, learning: 0, due: 0 };
  for (const card of cards) counts[queueOf(card)] += 1;
  return counts;
}

export const progressOf = (reviewed: number, remaining: number) =>
  reviewed + remaining === 0 ? 0 : reviewed / (reviewed + remaining);
