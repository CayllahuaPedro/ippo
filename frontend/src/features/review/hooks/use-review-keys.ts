import { useEffect } from "react";
import type { Rating } from "../types";

const RATING_KEYS: Record<string, Rating> = { "1": 1, "2": 2, "3": 3, "4": 4 };

type Options = {
  enabled: boolean;
  revealed: boolean;
  reveal: () => void;
  rate: (rating: Rating) => void;
};

export function useReviewKeys({ enabled, revealed, reveal, rate }: Options) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select")) return;
      if (!revealed && (event.key === " " || event.key === "Enter")) {
        event.preventDefault();
        reveal();
        return;
      }
      const rating = RATING_KEYS[event.key];
      if (revealed && rating) {
        event.preventDefault();
        rate(rating);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, revealed, reveal, rate]);
}
