import { useEffect, useState } from "react";
import { createDeckClient } from "../model/deck-client";
import type { DeckClient, DeckOptions } from "../types";

const defaultClient = createDeckClient();

export function useDeckOptions(deckId: string | undefined, client: DeckClient = defaultClient) {
  const [options, setOptions] = useState<DeckOptions | null>(null);

  useEffect(() => {
    if (!deckId) return;
    let current = true;
    client
      .options(deckId)
      .then((loaded) => {
        if (current && typeof loaded !== "string") setOptions(loaded);
      })
      .catch((error) => console.error("[ippo] could not load the deck options", error));
    return () => {
      current = false;
    };
  }, [client, deckId]);

  return deckId ? options : null;
}
