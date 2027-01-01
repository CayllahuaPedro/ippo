"use client";

import { useState } from "react";
import { IconClock, IconClose, IconPlus } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import type { TutorChat } from "../hooks/use-tutor-chat";
import { useTutorHistory } from "../hooks/use-tutor-history";
import type { ConversationStore } from "../model/conversation-store";
import type { Conversation } from "../types";
import { ChosenText } from "./chosen-text";
import { NewConversation } from "./new-conversation";
import { TutorComposer } from "./tutor-composer";
import { TutorHistory } from "./tutor-history";
import { TutorThread } from "./tutor-thread";

/** From here on, the learner is told how many questions are left. */
const FEW_QUESTIONS = 3;

type TutorPanelProps = {
  chat: TutorChat;
  store: ConversationStore | null;
  /** Ready to type at once. Off on phones, where the keyboard would cover the panel. */
  autoFocus?: boolean;
  onNew: () => void;
  onOpen: (conversation: Conversation) => void;
  onRemoveText: () => void;
  /** Goes back to the selected text; null when nothing is selected. */
  onShow: ((view: "look-up" | "translate") => void) | null;
  onClose: () => void;
};

type View = "thread" | "history";

export function TutorPanel({
  chat,
  store,
  autoFocus = false,
  onNew,
  onOpen,
  onRemoveText,
  onShow,
  onClose,
}: TutorPanelProps) {
  const [view, setView] = useState<View>("thread");
  const [drafts, setDrafts] = useState(0);
  const fresh = chat.turns.length === 0 && !chat.thinking;
  const history = useTutorHistory(store, view === "history" || fresh, chat.forget);
  const text = chat.topic?.sentence;

  const startNew = () => {
    onNew();
    setView("thread");
    setDrafts((count) => count + 1);
  };
  const open = (conversation: Conversation) => {
    onOpen(conversation);
    setView("thread");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="-mr-2 flex flex-none items-center gap-1">
        <h2 className="m-0 flex-1 text-[17px] font-medium">
          {view === "history" ? "History" : fresh ? "New conversation" : "Tutor"}
        </h2>
        <HeaderButton label="New conversation" onClick={startNew}>
          <IconPlus className="h-[18px] w-[18px]" />
        </HeaderButton>
        {store ? (
          <HeaderButton
            label="History"
            pressed={view === "history"}
            onClick={() => setView(view === "thread" ? "history" : "thread")}
          >
            <IconClock className="h-[18px] w-[18px]" />
          </HeaderButton>
        ) : null}
        <HeaderButton label="Close tutor" onClick={onClose}>
          <IconClose className="h-[18px] w-[18px]" />
        </HeaderButton>
      </div>

      {view === "history" ? (
        <TutorHistory history={history} onOpen={open} />
      ) : (
        <>
          {text ? <ChosenText text={text} onRemove={fresh ? onRemoveText : null} onShow={onShow} /> : null}

          {fresh ? (
            <NewConversation recent={history.recent} onOpen={open} onSeeAll={() => setView("history")} />
          ) : (
            <TutorThread
              turns={chat.turns}
              waiting={chat.waiting}
              error={chat.error}
              onRetry={chat.canRetry ? chat.retry : null}
            />
          )}

          {chat.remaining !== null && chat.remaining <= FEW_QUESTIONS ? (
            <p role="status" className="m-0 flex-none text-[14px] text-muted tabular-nums">
              {chat.remaining} {chat.remaining === 1 ? "question" : "questions"} left today
            </p>
          ) : null}

          <TutorComposer
            key={drafts}
            onSend={chat.send}
            disabled={chat.thinking}
            autoFocus={autoFocus}
            placeholder={text ? "Ask about this text…" : "Ask a question…"}
          />
        </>
      )}
    </div>
  );
}

type HeaderButtonProps = { label: string; pressed?: boolean; onClick: () => void; children: React.ReactNode };

function HeaderButton({ label, pressed, onClick, children }: HeaderButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-[var(--radius-control)] transition-colors hover:bg-wash hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11",
        pressed ? "bg-wash text-ink" : "text-muted",
      )}
    >
      {children}
    </button>
  );
}
