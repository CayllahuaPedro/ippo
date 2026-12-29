import type { CardState } from "../types";
import { dueIn } from "./due-in";

export function dueLabel(card: { state: CardState; due: string }, now: Date): string {
  if (card.state === "new") return "New";
  return Date.parse(card.due) <= now.getTime() ? "Now" : dueIn(card.due, now);
}
