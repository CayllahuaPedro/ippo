"use client";

import { useId } from "react";
import { IconClose } from "@/components/ui/icons";
import type { TutorHistoryState } from "../hooks/use-tutor-history";
import type { Conversation } from "../types";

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

      <ul className="-mx-2 min-h-0 flex-1 overflow-y-auto">
        {results.map((conversation) => (
          <li key={conversation.id} className="group flex items-start gap-1 rounded-[var(--radius-control)] hover:bg-wash">
            <button
              type="button"
              onClick={() => onOpen(conversation)}
              className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 px-2 py-2.5 text-left"
            >
              <span lang="ja" className="font-jp text-[16px] leading-[1.5] text-ink">
                {conversation.sentence}
              </span>
              <span className="text-[13px] text-muted">
                {conversation.bookTitle} · {new Date(conversation.updatedAt).toLocaleDateString()}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void remove(conversation.id)}
              aria-label="Delete conversation"
              className="mt-2 mr-1 flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-faint transition-colors hover:text-ink"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
