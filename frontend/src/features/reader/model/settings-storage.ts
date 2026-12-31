import { TRANSLATE_LANGUAGES } from "@ippo/api/translate-languages";
import type { ExplainLanguage } from "@/lib/types";
import type { FuriganaMode, ReaderFont, ReaderMode, TextSize } from "../types";
import { DEFAULT_TEXT_SIZE, isTextSize } from "./text-size";

/** Reading preferences, as they are persisted between visits. */
export type ReaderSettingsValues = {
  furigana: FuriganaMode;
  mode: ReaderMode;
  textSize: TextSize;
  font: ReaderFont;
  explainIn: ExplainLanguage;
  /** Null follows the language of explanations. */
  translateTo: string | null;
};

export const STORAGE_KEY = "nihon-ai.reader-settings";

export const defaultSettings: ReaderSettingsValues = {
  furigana: "hover",
  mode: "learn",
  textSize: DEFAULT_TEXT_SIZE,
  font: "gothic",
  explainIn: "es",
  translateTo: null,
};

const FURIGANA: FuriganaMode[] = ["hover", "always", "off"];
const MODES: ReaderMode[] = ["learn", "book", "dense"];
const FONTS: ReaderFont[] = ["gothic", "mincho", "rounded", "textbook"];
const LANGUAGES: ExplainLanguage[] = ["es", "en"];

function pick<T extends string>(allowed: T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * Stored settings are attacker-adjacent in the mildest sense — anyone can edit
 * localStorage — and stale after a rename. Either way an unrecognised value
 * must fall back rather than reach the page as a bogus mode.
 */
export function parseSettings(raw: string | null): ReaderSettingsValues {
  if (!raw) return defaultSettings;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return defaultSettings;
  }

  if (typeof parsed !== "object" || parsed === null) return defaultSettings;
  const values = parsed as Partial<ReaderSettingsValues>;

  return {
    furigana: pick(FURIGANA, values.furigana, defaultSettings.furigana),
    mode: pick(MODES, values.mode, defaultSettings.mode),
    textSize: isTextSize(values.textSize) ? values.textSize : defaultSettings.textSize,
    font: pick(FONTS, values.font, defaultSettings.font),
    explainIn: pick(LANGUAGES, values.explainIn, defaultSettings.explainIn),
    translateTo: TRANSLATE_LANGUAGES.find((code) => code === values.translateTo) ?? null,
  };
}

/** A private window or blocked site data just means defaults. */
export function readSettings(): ReaderSettingsValues {
  try {
    return parseSettings(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return defaultSettings;
  }
}

/** Preferences are a convenience; failing to persist is not an error. */
export function writeSettings(values: ReaderSettingsValues): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
  } catch {
    // Nothing to recover: the next visit simply starts from defaults.
  }
}
