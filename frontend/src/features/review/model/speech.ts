/** Plays Japanese aloud. Text-to-speech today; recorded audio can implement the same port. */
export type Speaker = {
  /** Calls back with whether it can speak now, and again whenever that changes. */
  watch: (onChange: (available: boolean) => void) => () => void;
  speak: (text: string) => void;
  stop: () => void;
};

type Synthesis = Pick<
  SpeechSynthesis,
  "getVoices" | "speak" | "cancel" | "addEventListener" | "removeEventListener"
>;

const JAPANESE = /^ja\b/i;

export function japaneseVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  // Android reports "ja_JP".
  const japanese = voices.filter((voice) => JAPANESE.test(voice.lang.replace("_", "-")));
  return japanese.find((voice) => voice.default) ?? japanese.find((voice) => voice.localService) ?? japanese[0] ?? null;
}

const browserSynthesis = (): Synthesis | undefined =>
  typeof window === "undefined" ? undefined : window.speechSynthesis;

export function createSpeechSpeaker(
  synthesis: () => Synthesis | undefined = browserSynthesis,
  utter: (text: string) => SpeechSynthesisUtterance = (text) => new SpeechSynthesisUtterance(text),
): Speaker {
  const voice = () => japaneseVoice(synthesis()?.getVoices() ?? []);
  return {
    watch(onChange) {
      const speech = synthesis();
      const report = () => onChange(voice() !== null);
      report();
      // Chrome loads its voices after the page, so the first answer is often "none".
      speech?.addEventListener("voiceschanged", report);
      return () => speech?.removeEventListener("voiceschanged", report);
    },
    speak(text) {
      const speech = synthesis();
      const japanese = voice();
      if (!speech || !japanese || !text) return;
      const utterance = utter(text);
      utterance.voice = japanese;
      utterance.lang = "ja-JP";
      speech.cancel();
      speech.speak(utterance);
    },
    stop() {
      synthesis()?.cancel();
    },
  };
}

/** The reading rather than the word: a voice guesses at 人気 (にんき or ひとけ), but not at kana. */
export const spokenForm = ({ word, reading }: { word: string; reading: string }) => reading || word;
