import { useCallback, useEffect, useState } from "react";
import { createReviewClient } from "../model/review-client";
import type { Rating, ReviewCard, ReviewClient, SessionStatus } from "../types";

const defaultClient = createReviewClient();

export function useReviewSession(client: ReviewClient = defaultClient) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [queue, setQueue] = useState<ReviewCard[]>([]);
  const [nextDueAt, setNextDueAt] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const due = await client.due();
      if (due === "signed-out") return setStatus("signed-out");
      setQueue(due.cards);
      setNextDueAt(due.nextDueAt);
      setRevealed(false);
      setStatus(due.cards.length > 0 ? "reviewing" : "done");
    } catch (error) {
      console.error("[ippo] could not load due cards", error);
      setStatus("failed");
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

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
    current,
    revealed,
    remaining: queue.length,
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
