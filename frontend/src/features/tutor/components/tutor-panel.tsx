"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { TutorChat } from "../hooks/use-tutor-chat";
import { useTutorHistory } from "../hooks/use-tutor-history";
import type { ConversationStore } from "../model/conversation-store";
import type { Conversation } from "../types";
import { RubyText } from "./ruby-text";
import { TutorComposer } from "./tutor-composer";
import { TutorHistory } from "./tutor-history";
import { TutorThread } from "./tutor-thread";

type TutorPanelProps = {
  chat: TutorChat;
  store: ConversationStore | null;
  className?: string;
};

type View = "thread" | "history";

export function TutorPanel({ chat, store, className }: TutorPanelProps) {
  const [view, setView] = useState<View>("thread");
  const [shownTopic, setShownTopic] = useState(chat.topic);
  const history = useTutorHistory(store, view === "history", chat.forget);

  if (chat.topic !== shownTopic) {
    setShownTopic(chat.topic);
    if (chat.topic) setView("thread");
  }

  const open = (conversation: Conversation) => {
    chat.open(conversation);
    setView("thread");
  };

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-5", className)}>
      {store ? (
        <button
          type="button"
          onClick={() => setView(view === "thread" ? "history" : "thread")}
          className="flex-none cursor-pointer self-start text-[14px] text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
        >
          {view === "thread" ? "History" : "Back to conversation"}
        </button>
      ) : null}

      {view === "history" ? (
        <TutorHistory history={history} onOpen={open} />
      ) : (
        <>
          {chat.topic ? (
            <p lang="ja" className="flex-none border-b border-hairline pb-3 font-jp text-[17px] leading-[1.6] text-ink">
              <RubyText text={chat.topic.sentence} />
            </p>
          ) : null}

          <TutorThread
            turns={chat.turns}
            thinking={chat.thinking}
            waiting={chat.waiting}
            error={chat.error}
            onRetry={chat.canRetry ? chat.retry : null}
            emptyHint="Tap a word and choose “Explain this sentence”."
          />

          <TutorComposer
            onSend={chat.send}
            disabled={chat.thinking}
            placeholder="Ask about this sentence…"
          />
        </>
      )}
    </div>
  );
}
