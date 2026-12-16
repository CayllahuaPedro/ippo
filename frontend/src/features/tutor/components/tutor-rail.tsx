"use client";

import { IconClose } from "@/components/ui/icons";
import type { TutorChat } from "../hooks/use-tutor-chat";
import type { ConversationStore } from "../model/conversation-store";
import { TutorPanel } from "./tutor-panel";

/** The desktop home for the tutor. On phones the same panel arrives in a
 *  sheet instead — see the book reader. */
type TutorRailProps = { chat: TutorChat; store: ConversationStore | null; onClose: () => void };

export function TutorRail({ chat, store, onClose }: TutorRailProps) {
  return (
    <aside
      aria-label="Tutor"
      className="hidden w-[380px] flex-none border-l border-hairline bg-ground px-6 py-8 lg:sticky lg:top-[var(--header-h)] lg:flex lg:h-[calc(100svh-var(--header-h))] lg:min-h-0 lg:flex-col lg:gap-5"
    >
      <div className="flex flex-none items-center justify-between">
        <h2 className="text-[17px] font-medium">Tutor</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tutor"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink"
        >
          <IconClose className="h-[18px] w-[18px]" />
        </button>
      </div>

      <TutorPanel chat={chat} store={store} />
    </aside>
  );
}
