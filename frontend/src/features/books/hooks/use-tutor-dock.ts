import { useCallback, useState } from "react";
import type { TutorChat, TutorTopic } from "@/features/tutor";

/** Whether the tutor panel is up beside the text. Asking it to explain closes
 *  the dictionary first, so a phone never stacks one sheet on another. */
export function useTutorDock(chat: Pick<TutorChat, "explain">, clearPick: () => void) {
  const [open, setOpen] = useState(false);
  const { explain: ask } = chat;

  const explain = useCallback(
    (topic: TutorTopic) => {
      clearPick();
      ask(topic);
      setOpen(true);
    },
    [ask, clearPick],
  );

  const close = useCallback(() => setOpen(false), []);

  return { open, explain, close };
}
