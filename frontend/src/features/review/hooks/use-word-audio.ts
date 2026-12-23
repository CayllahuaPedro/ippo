import { useCallback, useEffect, useState } from "react";
import { createSpeechSpeaker, type Speaker, spokenForm } from "../model/speech";

const defaultSpeaker = createSpeechSpeaker();

type Spoken = { id: string; word: string; reading: string };

/** Speaks a card's word when its answer is revealed. `play` is null when nothing can speak. */
export function useWordAudio(card: Spoken | null, revealed: boolean, speaker: Speaker = defaultSpeaker) {
  const [available, setAvailable] = useState(false);
  const id = card?.id;
  const text = card ? spokenForm(card) : "";

  useEffect(() => speaker.watch(setAvailable), [speaker]);

  const play = useCallback(() => speaker.speak(text), [speaker, text]);

  // Keyed on the card, not on its text: editing a revealed card must not speak it again.
  useEffect(() => {
    if (!id || !revealed) return;
    play();
    return () => speaker.stop();
  }, [id, revealed, speaker]);

  return { play: available && revealed ? play : null };
}
