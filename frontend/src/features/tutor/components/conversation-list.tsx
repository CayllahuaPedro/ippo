import { IconClose } from "@/components/ui/icons";
import type { Conversation } from "../types";

type ConversationListProps = {
  conversations: Conversation[];
  onOpen: (conversation: Conversation) => void;
  onRemove?: (id: string) => void;
};

/** A conversation without a text is known by its first question. */
function Title({ conversation }: { conversation: Conversation }) {
  const { sentence, turns } = conversation;
  if (sentence) {
    return (
      <span lang="ja" className="line-clamp-2 font-jp text-[16px] leading-[1.5] text-ink">
        {sentence}
      </span>
    );
  }
  const first = turns.find((turn) => turn.role === "learner");
  return <span className="line-clamp-2 text-[16px] leading-[1.5] text-ink">{first?.text}</span>;
}

export function ConversationList({ conversations, onOpen, onRemove }: ConversationListProps) {
  return (
    <ul className="-mx-2">
      {conversations.map((conversation) => (
        <li key={conversation.id} className="flex items-start gap-1 rounded-[var(--radius-control)] hover:bg-wash">
          <button
            type="button"
            onClick={() => onOpen(conversation)}
            className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 px-2 py-2.5 text-left"
          >
            <Title conversation={conversation} />
            <span className="text-[13px] text-muted">
              {conversation.bookTitle} · {new Date(conversation.updatedAt).toLocaleDateString()}
            </span>
          </button>
          {onRemove ? (
            <button
              type="button"
              onClick={() => onRemove(conversation.id)}
              aria-label="Delete conversation"
              className="mt-2 mr-1 flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-faint transition-colors hover:text-ink"
            >
              <IconClose className="h-4 w-4" />
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
