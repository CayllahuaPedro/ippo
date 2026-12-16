"use client";

import { cn } from "@/lib/cn";
import type { TutorChat } from "../hooks/use-tutor-chat";
import { TutorComposer } from "./tutor-composer";
import { TutorThread } from "./tutor-thread";

type TutorPanelProps = {
  chat: TutorChat;
  className?: string;
};

export function TutorPanel({ chat, className }: TutorPanelProps) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-5", className)}>
      {chat.topic ? (
        <p lang="ja" className="flex-none border-b border-hairline pb-3 font-jp text-[17px] leading-[1.6] text-ink">
          {chat.topic.sentence}
        </p>
      ) : null}

      <TutorThread
        turns={chat.turns}
        thinking={chat.thinking}
        waiting={chat.waiting}
        error={chat.error}
        onRetry={chat.retry}
        emptyHint="Tap a word and choose “Explain this sentence”."
      />

      <TutorComposer
        onSend={chat.send}
        disabled={chat.thinking}
        suggestions={[]}
        placeholder="Ask about this sentence…"
      />
    </div>
  );
}
