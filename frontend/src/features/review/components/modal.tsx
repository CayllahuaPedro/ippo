"use client";

import { useId, useLayoutEffect, useRef } from "react";

type ModalProps = {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
};

export function Modal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100svh-2rem)] w-[min(32rem,calc(100%-2rem))] overscroll-contain rounded-[var(--radius-panel)] border border-hairline bg-ground p-0 text-ink shadow-[var(--shadow-float)] backdrop:bg-scrim/50"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <h2 id={titleId} className="text-[20px] leading-tight font-medium">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
