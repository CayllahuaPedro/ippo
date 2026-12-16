"use client";

import { useEffect, useState } from "react";
import { type ConversationStore, openConversations } from "../model/conversation-store";

/** The device's tutor history, or null while it opens or when the browser
 *  refuses IndexedDB; the tutor then works without keeping anything. */
export function useConversationStore(
  open: () => Promise<ConversationStore> = openConversations,
): ConversationStore | null {
  const [store, setStore] = useState<ConversationStore | null>(null);

  useEffect(() => {
    let live = true;
    open().then(
      (opened) => {
        if (live) setStore(opened);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [open]);

  return store;
}
