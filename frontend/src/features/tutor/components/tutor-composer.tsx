"use client";

import { useId, useState } from "react";
import { IconArrowUp } from "@/components/ui/icons";

const MAX_QUESTION = 500;

type TutorComposerProps = {
  onSend: (question: string) => void;
  disabled: boolean;
  placeholder: string;
  autoFocus?: boolean;
};

export function TutorComposer({
  onSend,
  disabled,
  placeholder,
  autoFocus,
}: TutorComposerProps) {
  const [draft, setDraft] = useState("");
  const inputId = useId();

  const submit = (question: string) => {
    if (disabled || !question.trim()) return;
    onSend(question);
    setDraft("");
  };

  return (
    <div className="flex flex-none flex-col gap-2.5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(draft);
        }}
        className="flex items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-ground py-1.5 pr-1.5 pl-4 transition-colors focus-within:border-accent focus-within:shadow-[0_0_0_1px_var(--color-accent)]"
      >
        <label htmlFor={inputId} className="sr-only">
          Ask the tutor
        </label>
        <input
          id={inputId}
          type="text"
          value={draft}
          maxLength={MAX_QUESTION}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          autoFocus={autoFocus}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink focus:outline-none"
        />
        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          aria-label="Send question"
          className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-[var(--radius-control)] bg-accent text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-default disabled:bg-track disabled:text-faint"
        >
          <IconArrowUp className="h-[18px] w-[18px]" />
        </button>
      </form>
    </div>
  );
}
