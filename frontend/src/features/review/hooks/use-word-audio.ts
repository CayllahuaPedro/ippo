import { useCallback, useEffect, useState } from "react";
import { createSpeechSpeaker, type Speaker, spokenForm } from "../model/speech";

const defaultSpeaker = createSpeechSpeaker();

type Spoken = { id: string; word: string; reading: string; sentence: string };

/** Speaks a card's word when its answer is revealed. `audio` is null when nothing can speak. */
export function useWordAudio(card: Spoken | null, revealed: boolean, speaker: Speaker = defaultSpeaker) {
  const [available, setAvailable] = useState(false);
  const id = card?.id;
  const word = card ? spokenForm(card) : "";
  const sentence = card?.sentence ?? "";

  useEffect(() => speaker.watch(setAvailable), [speaker]);

  const sayWord = useCallback(() => speaker.speak(word), [speaker, word]);
  const saySentence = useCallback(() => speaker.speak(sentence), [speaker, sentence]);

  // Keyed on the card, not on its text: editing a revealed card must not speak it again.
  useEffect(() => {
    if (!id || !revealed) return;
    sayWord();
    return () => speaker.stop();
  }, [id, revealed, speaker]);

  return available && revealed ? { word: sayWord, sentence: saySentence } : null;
}
