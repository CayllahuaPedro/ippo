"use client";

import { createContext, useContext } from "react";
import type { ExplainLanguage } from "@/lib/types";
import type { FuriganaMode, ReaderFont, ReaderMode, TextSize } from "../types";

export type ReaderSettings = {
  furigana: FuriganaMode;
  mode: ReaderMode;
  textSize: TextSize;
  font: ReaderFont;
  explainIn: ExplainLanguage;
  translateTo: string | null;
  setFurigana: (value: FuriganaMode) => void;
  setMode: (value: ReaderMode) => void;
  setTextSize: (value: TextSize) => void;
  setFont: (value: ReaderFont) => void;
  setExplainIn: (value: ExplainLanguage) => void;
  setTranslateTo: (value: string | null) => void;
};

/** Exported for the provider only; consumers go through the hook. */
export const ReaderSettingsContext = createContext<ReaderSettings | null>(null);

export function useReaderSettings(): ReaderSettings {
  const value = useContext(ReaderSettingsContext);
  if (!value) {
    throw new Error("useReaderSettings must be used inside ReaderSettingsProvider");
  }
  return value;
}
