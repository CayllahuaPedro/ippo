import { useCallback, useEffect, useState } from "react";
import { type KnownWords, sharedKnownWords } from "../model/known-words-store";

const EMPTY: ReadonlySet<string> = new Set();

const withWord = (set: ReadonlySet<string>, itemId: string) => new Set([...set, itemId]);

const withoutWord = (set: ReadonlySet<string>, itemId: string) => {
  const next = new Set(set);
  next.delete(itemId);
  return next;
};

export function useKnownWords(open: () => Promise<KnownWords> = sharedKnownWords) {
  const [known, setKnown] = useState<ReadonlySet<string>>(EMPTY);

  useEffect(() => {
    let live = true;
    open()
      .then((store) => store.list())
      .then(
        (stored) => live && setKnown((current) => new Set([...stored, ...current])),
        (error: unknown) => console.error("[ippo] could not load known words", error),
      );
    return () => {
      live = false;
    };
  }, [open]);

  const markKnown = useCallback(
    async (itemId: string) => {
      setKnown((current) => withWord(current, itemId));
      try {
        await (await open()).add(itemId);
      } catch (error) {
        console.error("[ippo] could not save a known word", error);
        setKnown((current) => withoutWord(current, itemId));
      }
    },
    [open],
  );

  const markUnknown = useCallback(
    async (itemId: string) => {
      setKnown((current) => withoutWord(current, itemId));
      try {
        await (await open()).remove(itemId);
      } catch (error) {
        console.error("[ippo] could not forget a known word", error);
        setKnown((current) => withWord(current, itemId));
      }
    },
    [open],
  );

  return { known, markKnown, markUnknown };
}
