import { useCallback, useEffect, useState } from "react";
import { progressOf, queueCounts, queueOf } from "../model/queue";
import { createReviewClient } from "../model/review-client";
import type { DeckInfo, Rating, ReviewCard, ReviewClient, SessionStatus } from "../types";

const defaultClient = createReviewClient();
const SESSION_WINDOW_MS = 20 * 60_000;

function isDueWithinSession(nextDueAt: string | null) {
  return nextDueAt !== null && Date.parse(nextDueAt) - Date.now() <= SESSION_WINDOW_MS;
}

export function useReviewSession(client: ReviewClient = defaultClient, deckId?: string) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [queue, setQueue] = useState<ReviewCard[]>([]);
  const [nextDueAt, setNextDueAt] = useState<string | null>(null);
  const [deck, setDeck] = useState<DeckInfo | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const due = await client.due(deckId);
      if (due === "signed-out" || due === "missing") return setStatus(due);
      setDeck(due.deck ?? null);
      setQueue(due.cards);
      setNextDueAt(due.nextDueAt);
      setRevealed(false);
      if (due.cards.length > 0) setStatus("reviewing");
      else setStatus(isDueWithinSession(due.nextDueAt) ? "waiting" : "done");
    } catch (error) {
      console.error("[ippo] could not load due cards", error);
      setStatus("failed");
    }
  }, [client, deckId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (status !== "waiting" || !nextDueAt) return;
    const delay = Math.max(0, Date.parse(nextDueAt) - Date.now());
    const timer = setTimeout(() => void load(), delay);
    return () => clearTimeout(timer);
  }, [status, nextDueAt, load]);

  const current = queue[0] ?? null;

  const reveal = useCallback(() => setRevealed(true), []);

  const rate = useCallback(
    async (rating: Rating) => {
      if (!current || !revealed || saving) return;
      setSaving(true);
      try {
        await client.review(current.id, rating);
        setSaveFailed(false);
        setReviewed((n) => n + 1);
        const rest = queue.slice(1);
        setQueue(rest);
        setRevealed(false);
        if (rest.length === 0) await load();
      } catch (error) {
        console.error("[ippo] could not save the review", error);
        setSaveFailed(true);
      } finally {
        setSaving(false);
      }
    },
    [client, current, revealed, saving, queue, load],
  );

  const reload = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  return {
    status,
    deck,
    current,
    revealed,
    remaining: queue.length,
    counts: queueCounts(queue),
    queue: current ? queueOf(current) : null,
    progress: progressOf(reviewed, queue.length),
    reviewed,
    nextDueAt,
    saving,
    saveFailed,
    reveal,
    rate,
    reload,
  };
}

export type ReviewSession = ReturnType<typeof useReviewSession>;
