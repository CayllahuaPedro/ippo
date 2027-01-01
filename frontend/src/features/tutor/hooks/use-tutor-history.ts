"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ConversationStore } from "../model/conversation-store";
import { searchConversations } from "../model/search-conversations";
import type { Conversation } from "../types";

const RECENT = 3;

export type TutorHistoryState = {
  query: string;
  setQuery: (query: string) => void;
  results: Conversation[];
  /** The latest few, whatever the search says. */
  recent: Conversation[];
  loaded: boolean;
  remove: (id: string) => Promise<void>;
};

/** Past conversations, read again each time the history is shown so it
 *  includes whatever was asked since it was last open. */
export function useTutorHistory(
  store: ConversationStore | null,
  active: boolean,
  onRemoved?: (id: string) => void,
): TutorHistoryState {
  const [all, setAll] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!store || !active) return;
    let live = true;
    store.list().then(
      (list) => {
        if (!live) return;
        setAll(list);
        setLoaded(true);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [store, active]);

  const remove = useCallback(
    async (id: string) => {
      if (!store) return;
      await store.remove(id);
      setAll((current) => current.filter((conversation) => conversation.id !== id));
      onRemoved?.(id);
    },
    [store, onRemoved],
  );

  const results = useMemo(() => searchConversations(all, query), [all, query]);

  const recent = useMemo(() => all.slice(0, RECENT), [all]);

  return { query, setQuery, results, recent, loaded, remove };
}
