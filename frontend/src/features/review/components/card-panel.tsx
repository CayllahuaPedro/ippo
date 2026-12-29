"use client";

import { useState } from "react";
import { sourceHref, sourceLabel } from "../model/source";
import type { BrowsedCard, CardEdit, Flag } from "../types";
import { CardEditor } from "./card-editor";
import { ConfirmDelete } from "./confirm-delete";
import { FlagPicker } from "./flag-picker";

type CardPanelProps = {
  card: BrowsedCard;
  onEdit: (edit: CardEdit) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
};

export function CardPanel({ card, onEdit, onDelete, onClose }: CardPanelProps) {
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function attempt(action: () => Promise<void>, failure: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (cause) {
      console.error("[ippo] card action failed", cause);
      setError(failure);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const save = async (edit: CardEdit) => {
    if (await attempt(() => onEdit(edit), "That edit didn't save. Check your connection and try again.")) onClose();
  };
  const toggleFlag = (flag: Flag) => {
    if (busy) return;
    void attempt(
      () => onEdit({ flag: card.flag === flag ? 0 : flag }),
      "That flag didn't save. Check your connection and try again.",
    );
  };
  const remove = () =>
    void attempt(onDelete, "The card wasn't deleted. Check your connection and try again.");

  return (
    <div className="flex flex-col gap-5">
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-control)] border border-hairline bg-wash px-4 py-3 text-[15px] text-ink"
        >
          {error}
        </p>
      ) : null}
      {deleting ? (
        <>
          <h2 className="text-[20px] leading-tight font-medium">Delete this card?</h2>
          <ConfirmDelete word={card.word} busy={busy} onConfirm={remove} onCancel={() => setDeleting(false)} />
        </>
      ) : (
        <>
          <CardEditor card={card} onSave={save} onCancel={onClose} />
          <hr className="m-0 border-0 border-t border-hairline" />
          <div role="group" aria-label="Flag" className="flex flex-col gap-2">
            <span aria-hidden className="text-[14px] text-muted">
              Flag
            </span>
            <FlagPicker flag={card.flag} onPick={toggleFlag} />
          </div>
          <a
            href={sourceHref(card.source)}
            target="_blank"
            rel="noreferrer"
            className="flex max-w-full flex-wrap items-baseline gap-x-2 text-[14px] text-muted no-underline transition-colors hover:text-accent"
          >
            <span className="truncate text-ink underline decoration-hairline decoration-1 underline-offset-4">
              {card.source.title || card.source.url}
            </span>
            <span className="tabular-nums">{sourceLabel(card.source)}</span>
            <span aria-hidden>↗</span>
          </a>
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className="w-fit cursor-pointer text-[15px] text-muted underline decoration-hairline underline-offset-4 transition-colors hover:text-ink"
          >
            Delete card
          </button>
        </>
      )}
    </div>
  );
}
