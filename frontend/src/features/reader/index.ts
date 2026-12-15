/** Public surface of the reader feature. */

export { DisplaySettings } from "./components/display-settings";
export {
  PassageText,
  passageTextLabels,
  type PassageTextLabels,
  type TokenPick,
} from "./components/passage-text";
export { ReaderSettingsProvider } from "./components/reader-settings-provider";
export {
  WordEntry,
  WordPopup,
  wordEntryLabels,
  type WordEntryLabels,
} from "./components/word-popup";
export { WordLegend } from "./components/word-legend";
export { wordMark } from "./components/word-marks";
export { type ReaderSettings, useReaderSettings } from "./hooks/use-reader-settings";
export { POPUP_WIDTH, popupPosition } from "./model/popup-position";
export { parseTokens } from "./model/tokenize";
export type {
  DictionaryEntry,
  FuriganaMode,
  KanjiBreakdown,
  Paragraph,
  Passage,
  ReaderMode,
  Segment,
  Token,
  WordQuery,
  WordState,
} from "./types";
export { dictionary, passage } from "./fixtures";
