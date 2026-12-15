import { useCallback, useEffect, useState } from "react";
import { createDeckClient } from "../model/deck-client";
import type { DeckClient, DeckListStatus, DeckSummary } from "../types";

const defaultClient = createDeckClient();

export function useDeckList(client: DeckClient = defaultClient) {
  const [status, setStatus] = useState<DeckListStatus>("loading");
  const [decks, setDecks] = useState<DeckSummary[]>([]);

  const load = useCallback(async () => {
    try {
      const list = await client.decks();
      if (list === "signed-out") return setStatus("signed-out");
      setDecks(list.decks);
      setStatus("ready");
    } catch (error) {
      console.error("[ippo] could not load decks", error);
      setStatus("failed");
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  return { status, decks, reload };
}
