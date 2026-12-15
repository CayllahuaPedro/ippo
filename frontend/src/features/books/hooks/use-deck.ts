import { useCallback, useEffect, useState } from "react";
import { type CardClient, createCardClient } from "../model/card-client";

const defaultClient = createCardClient();
const EMPTY: ReadonlySet<string> = new Set();

/** The item ids already in the learner's deck, so the text can mark them. */
export function useDeck(client: CardClient = defaultClient) {
  const [deck, setDeck] = useState<ReadonlySet<string>>(EMPTY);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    let live = true;
    void client.deck().then((result) => {
      if (!live) return;
      if (result === "signed-out") setSignedOut(true);
      else setDeck(result);
    });
    return () => {
      live = false;
    };
  }, [client]);

  const add = useCallback((itemId: string) => {
    setDeck((current) => (current.has(itemId) ? current : new Set([...current, itemId])));
  }, []);

  return { deck, signedOut, add };
}
