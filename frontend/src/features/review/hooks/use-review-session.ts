import { useCallback, useEffect, useState } from "react";
import { applyEdit } from "../model/apply-edit";
import { progressOf, queueCounts, queueOf } from "../model/queue";
import { createReviewClient } from "../model/review-client";
import type { CardEdit, DeckInfo, Rating, ReviewCard, ReviewClient, SessionStatus } from "../types";

type Undoable = { reviewId: string; card: ReviewCard };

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
  const [undoStack, setUndoStack] = useState<Undoable[]>([]);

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
        const { reviewId } = await client.review(current.id, rating);
        setSaveFailed(false);
        setUndoStack((stack) => [...stack, { reviewId, card: current }]);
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

  const undo = useCallback(async () => {
    const last = undoStack.at(-1);
    if (!last || saving) return;
    setSaving(true);
    try {
      if ((await client.undo(last.reviewId)) === "not-undoable") {
        setUndoStack([]);
        return;
      }
      setSaveFailed(false);
      setUndoStack((stack) => stack.slice(0, -1));
      setQueue((cards) => [last.card, ...cards.filter((c) => c.id !== last.card.id)]);
      setReviewed((n) => Math.max(0, n - 1));
      setRevealed(false);
      setStatus("reviewing");
    } catch (error) {
      console.error("[ippo] could not undo the review", error);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }, [client, undoStack, saving]);

  const edit = useCallback(
    async (changes: CardEdit) => {
      if (!current) return;
      await client.edit(current.id, changes);
      const patch = (card: ReviewCard) => (card.id === current.id ? applyEdit(card, changes) : card);
      setQueue((cards) => cards.map(patch));
      setUndoStack((stack) => stack.map((entry) => ({ ...entry, card: patch(entry.card) })));
    },
    [client, current],
  );

  const remove = useCallback(async () => {
    if (!current) return;
    await client.remove(current.id);
    setUndoStack((stack) => stack.filter((entry) => entry.card.id !== current.id));
    const rest = queue.slice(1);
    setQueue(rest);
    setRevealed(false);
    if (rest.length === 0) await load();
  }, [client, current, queue, load]);

  const reload = useCallback(() => {
    setStatus("loading");
    setUndoStack([]);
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
    canUndo: undoStack.length > 0,
    undo,
    edit,
    remove,
    reload,
  };
}

export type ReviewSession = ReturnType<typeof useReviewSession>;
