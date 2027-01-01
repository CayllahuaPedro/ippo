"use client";

import { useId } from "react";
import type { TutorHistoryState } from "../hooks/use-tutor-history";
import type { Conversation } from "../types";
import { ConversationList } from "./conversation-list";

type TutorHistoryProps = {
  history: TutorHistoryState;
  onOpen: (conversation: Conversation) => void;
};

export function TutorHistory({ history, onOpen }: TutorHistoryProps) {
  const searchId = useId();
  const { query, setQuery, results, loaded, remove } = history;
  const empty = query.trim() ? "No conversations match." : "No conversations yet.";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <label htmlFor={searchId} className="sr-only">
        Search conversations
      </label>
      <input
        id={searchId}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search a word, a sentence, an answer…"
        autoComplete="off"
        className="flex-none rounded-[var(--radius-control)] border border-hairline bg-ground px-4 py-2.5 text-[16px] text-ink transition-colors focus:border-accent focus:shadow-[0_0_0_1px_var(--color-accent)] focus:outline-none"
      />

      {loaded && results.length === 0 ? <p className="text-[15px] text-muted">{empty}</p> : null}

      <div className="-mx-2 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2">
        <ConversationList conversations={results} onOpen={onOpen} onRemove={(id) => void remove(id)} />
      </div>
    </div>
  );
}
