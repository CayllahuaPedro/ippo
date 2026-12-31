/** Public surface of the reader feature. */

export { DisplaySettings } from "./components/display-settings";
export {
  PassageText,
  passageTextLabels,
  type PassageTextLabels,
  type TokenPick,
} from "./components/passage-text";
export { PitchReading } from "./components/pitch-reading";
export { ReaderSettingsProvider } from "./components/reader-settings-provider";
export {
  WordEntry,
  wordEntryLabels,
  type WordEntryLabels,
} from "./components/word-entry";
export { WordLegend } from "./components/word-legend";
export { wordMark } from "./components/word-marks";
export { type ReaderSettings, useReaderSettings } from "./hooks/use-reader-settings";
export { useSelectingClick } from "./hooks/use-selecting-click";
export { pitchContour, pitchName, type MoraPitch } from "./model/pitch";
export { lastLineBox, POPUP_WIDTH, popupPosition } from "./model/popup-position";
export { readSelection, type ReadSelection } from "./model/read-selection";
export {
  MAX_SELECTION,
  type ResolvedSelection,
  resolveSelection,
  type TextRange,
  tokenText,
} from "./model/text-selection";
export { stepTextSize, TEXT_SIZES, textScale, textSizeStep } from "./model/text-size";
export { parseTokens } from "./model/tokenize";
export type {
  DictionaryEntry,
  EntryPart,
  FuriganaMode,
  KanjiBreakdown,
  Paragraph,
  Passage,
  ReaderFont,
  ReaderMode,
  Segment,
  TextSize,
  Token,
  WordQuery,
  WordState,
} from "./types";
export { dictionary, passage } from "./fixtures";
