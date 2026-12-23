import { useEffect } from "react";
import type { Flag, Rating } from "../types";

const RATING_KEYS: Record<string, Rating> = { "1": 1, "2": 2, "3": 3, "4": 4 };
const FLAG_KEYS: Record<string, Flag> = { "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7 };

type Options = {
  enabled: boolean;
  revealed: boolean;
  reveal: () => void;
  rate: (rating: Rating) => void;
  undo: () => void;
  edit: () => void;
  flag: (flag: Flag) => void;
  remove: () => void;
  replay: () => void;
  replaySentence: () => void;
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;

export function useReviewKeys({ enabled, revealed, reveal, rate, undo, edit, flag, remove, replay, replaySentence }: Options) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const command = event.ctrlKey || event.metaKey;
      const run = (action: () => void) => {
        event.preventDefault();
        action();
      };

      if (command && !event.altKey && !event.shiftKey) {
        if (event.key.toLowerCase() === "z") return run(undo);
        if (event.key === "Delete" || (event.metaKey && event.key === "Backspace")) return run(remove);
        const flagged = event.ctrlKey ? FLAG_KEYS[event.key] : undefined;
        if (flagged) return run(() => flag(flagged));
        return;
      }
      if (command || event.altKey) return;

      if (event.key.toLowerCase() === "e") return run(edit);
      if (revealed && event.key.toLowerCase() === "r") return run(replay);
      if (revealed && event.key.toLowerCase() === "s") return run(replaySentence);
      if (!revealed && (event.key === " " || event.key === "Enter")) return run(reveal);
      const rating = RATING_KEYS[event.key];
      if (revealed && rating) run(() => rate(rating));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, revealed, reveal, rate, undo, edit, flag, remove, replay, replaySentence]);
}
