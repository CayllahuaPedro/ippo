"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { CardEdit, ReviewCard } from "../types";
import { field, outline, primary } from "./styles";

type Editable = Pick<ReviewCard, "reading" | "gloss" | "sentence" | "translation" | "notes">;

const FIELDS = [
  { name: "reading", label: "Reading", maxLength: 100, multiline: false, japanese: true },
  { name: "gloss", label: "Meaning", maxLength: 2000, multiline: true, japanese: false },
  { name: "sentence", label: "Sentence", maxLength: 1000, multiline: true, japanese: true },
  { name: "translation", label: "Translation", maxLength: 1000, multiline: true, japanese: false },
  { name: "notes", label: "Notes", maxLength: 2000, multiline: true, japanese: false },
] as const;

function changesOf(card: Editable, values: Editable): CardEdit {
  const edit: CardEdit = {};
  for (const { name } of FIELDS) {
    const value = values[name].trim();
    if (value !== card[name]) edit[name] = value;
  }
  return edit;
}

type CardEditorProps = {
  card: Editable & Pick<ReviewCard, "word">;
  onSave: (edit: CardEdit) => void | Promise<void>;
  onCancel: () => void;
};

export function CardEditor({ card, onSave, onCancel }: CardEditorProps) {
  const [values, setValues] = useState<Editable>({
    reading: card.reading,
    gloss: card.gloss,
    sentence: card.sentence,
    translation: card.translation,
    notes: card.notes,
  });
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const edit = changesOf(card, values);
    if (Object.keys(edit).length === 0) return onCancel();
    setSaving(true);
    try {
      await onSave(edit);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p lang="ja" className="font-jp text-[28px] leading-tight font-medium">
        {card.word}
      </p>
      {FIELDS.map(({ name, label, maxLength, multiline, japanese }) => {
        const props = {
          id: `card-${name}`,
          value: values[name],
          maxLength,
          lang: japanese ? "ja" : undefined,
          className: cn(field, "w-full", japanese && "font-jp"),
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setValues((v) => ({ ...v, [name]: event.target.value })),
        };
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <label htmlFor={props.id} className="text-[14px] text-muted">
              {label}
            </label>
            {multiline ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
          </div>
        );
      })}
      <div className="flex flex-wrap justify-end gap-3 pt-1">
        <button type="button" onClick={onCancel} className={outline}>
          Cancel
        </button>
        <button type="submit" disabled={saving} className={cn(primary, "disabled:opacity-60")}>
          Save
        </button>
      </div>
    </form>
  );
}
