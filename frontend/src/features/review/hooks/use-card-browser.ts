import { useCallback, useEffect, useRef, useState } from "react";
import { applyEdit } from "../model/apply-edit";
import { createBrowseClient } from "../model/browse-client";
import type { BrowseClient, BrowsedCard, CardEdit, CardFilter, DeckListStatus } from "../types";

const defaultClient = createBrowseClient();
const TYPING_PAUSE_MS = 250;
const EVERY_CARD: CardFilter = { text: "", deck: null, flag: null };

export function useCardBrowser(client: BrowseClient = defaultClient) {
  const [status, setStatus] = useState<DeckListStatus>("loading");
  const [filter, setFilter] = useState<CardFilter>(EVERY_CARD);
  const [applied, setApplied] = useState<CardFilter>(EVERY_CARD);
  const [cards, setCards] = useState<BrowsedCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    if (filter === applied) return;
    const typing = filter.text !== applied.text;
    const timer = setTimeout(() => setApplied(filter), typing ? TYPING_PAUSE_MS : 0);
    return () => clearTimeout(timer);
  }, [filter, applied]);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoadingMore(false);
    setMoreFailed(false);
    try {
      const page = await client.cards(applied, 0);
      if (request !== latest.current) return;
      if (page === "signed-out") return setStatus("signed-out");
      setCards(page.cards);
      setTotal(page.total);
      setStatus("ready");
    } catch (error) {
      if (request !== latest.current) return;
      console.error("[ippo] could not load the cards", error);
      setStatus("failed");
    }
  }, [client, applied]);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  const loadMore = useCallback(async () => {
    const request = latest.current;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await client.cards(applied, cards.length);
      if (request !== latest.current) return;
      if (page === "signed-out") return setStatus("signed-out");
      setCards((shown) => {
        const seen = new Set(shown.map((card) => card.id));
        return [...shown, ...page.cards.filter((card) => !seen.has(card.id))];
      });
      setTotal(page.total);
    } catch (error) {
      if (request !== latest.current) return;
      console.error("[ippo] could not load more cards", error);
      setMoreFailed(true);
    } finally {
      if (request === latest.current) setLoadingMore(false);
    }
  }, [client, applied, cards.length]);

  const edit = useCallback(
    async (id: string, changes: CardEdit) => {
      await client.edit(id, changes);
      setCards((shown) => shown.map((card) => (card.id === id ? applyEdit(card, changes) : card)));
    },
    [client],
  );

  const remove = useCallback(
    async (id: string) => {
      await client.remove(id);
      setCards((shown) => shown.filter((card) => card.id !== id));
      setTotal((n) => Math.max(0, n - 1));
    },
    [client],
  );

  const filtered = applied.text.trim() !== "" || applied.deck !== null || applied.flag !== null;
  const clear = useCallback(() => setFilter(EVERY_CARD), []);

  return { status, filter, setFilter, clear, filtered, cards, total, loadingMore, moreFailed, reload, loadMore, edit, remove };
}
