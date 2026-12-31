import type { Conversation } from "../types";
import { ConversationList } from "./conversation-list";

type NewConversationProps = {
  recent: Conversation[];
  onOpen: (conversation: Conversation) => void;
  onSeeAll: () => void;
};

export function NewConversation({ recent, onOpen, onSeeAll }: NewConversationProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto overscroll-contain px-2 -mx-2">
      <p className="m-0 text-[15px] text-muted">Ask about Japanese, Japanese culture or the text you are reading.</p>
      {recent.length > 0 ? (
        <section aria-label="Earlier conversations">
          <div className="flex items-center justify-between text-[14px] text-muted">
            <h3 className="m-0 text-[14px] font-normal">Earlier conversations</h3>
            <button
              type="button"
              onClick={onSeeAll}
              className="cursor-pointer py-1.5 text-accent underline underline-offset-4 transition-colors hover:text-accent-hover pointer-coarse:py-3"
            >
              See all
            </button>
          </div>
          <ConversationList conversations={recent} onOpen={onOpen} />
        </section>
      ) : null}
    </div>
  );
}
