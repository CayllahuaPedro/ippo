import { useCallback, useEffect, useState } from "react";
import { createDeckClient } from "../model/deck-client";
import type { DeckClient, DeckOptions, DeckSummary } from "../types";

const defaultClient = createDeckClient();

type OverviewStatus = "loading" | "signed-out" | "failed" | "missing" | "ready";

export function useDeckOverview(deckId: string, client: DeckClient = defaultClient) {
  const [status, setStatus] = useState<OverviewStatus>("loading");
  const [deck, setDeck] = useState<DeckSummary | null>(null);
  const [options, setOptions] = useState<DeckOptions | null>(null);

  const loadDeck = useCallback(async () => {
    const list = await client.decks();
    if (list === "signed-out") return "signed-out";
    return list.decks.find((d) => d.id === deckId) ?? "missing";
  }, [client, deckId]);

  const load = useCallback(async () => {
    try {
      const [found, saved] = await Promise.all([loadDeck(), client.options(deckId)]);
      if (found === "signed-out" || saved === "signed-out") return setStatus("signed-out");
      if (found === "missing" || saved === "missing") return setStatus("missing");
      setDeck(found);
      setOptions(saved);
      setStatus("ready");
    } catch (error) {
      console.error("[ippo] could not load the deck", error);
      setStatus("failed");
    }
  }, [client, deckId, loadDeck]);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  const save = useCallback(
    async (next: DeckOptions) => {
      try {
        setOptions(await client.saveOptions(deckId, next));
      } catch (error) {
        console.error("[ippo] could not save the deck options", error);
        return false;
      }
      try {
        const found = await loadDeck();
        if (typeof found !== "string") setDeck(found);
      } catch (error) {
        console.error("[ippo] could not refresh the deck", error);
      }
      return true;
    },
    [client, deckId, loadDeck],
  );

  return { status, deck, options, reload, save };
}
