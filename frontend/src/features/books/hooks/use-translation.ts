import { useCallback, useEffect, useRef, useState } from "react";
import { createTranslateClient, type Translate, type Translation } from "../model/translate-client";
import { openTranslations, type TranslationStore } from "../model/translation-store";

export type TranslationView = Translation | { kind: "loading" };

type Wanted = { text: string | null; to: string; active: boolean };

const defaultClient = createTranslateClient();
const LOADING: TranslationView = { kind: "loading" };

export function useTranslation(
  { text, to, active }: Wanted,
  translate: Translate = defaultClient,
  open: () => Promise<TranslationStore> = openTranslations,
) {
  const [answer, setAnswer] = useState<{ key: string; value: Translation } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const store = useRef<Promise<TranslationStore | null> | null>(null);
  const requests = useRef(new Map<string, Promise<Translation>>());
  const key = text === null ? null : `${to}\n${text}`;

  // A browser that refuses to keep anything still translates.
  const storage = useCallback(() => (store.current ??= open().catch(() => null)), [open]);

  const kept = useCallback(
    async (of: string, language: string) => {
      const found = (await storage())?.get(of, language);
      return (await found?.catch(() => null)) ?? null;
    },
    [storage],
  );

  const find = useCallback(
    async (of: string, language: string): Promise<Translation> => {
      const saved = await kept(of, language);
      if (saved !== null) return { kind: "done", text: saved };
      const fresh = await translate(of, language);
      if (fresh.kind === "done") {
        void storage().then((opened) => opened?.put(of, language, fresh.text).catch(() => {}));
      }
      return fresh;
    },
    [kept, storage, translate],
  );

  useEffect(() => {
    if (!active || text === null || key === null) return;
    let live = true;
    const pending = requests.current.get(key) ?? find(text, to);
    requests.current.set(key, pending);
    void pending.then((value) => {
      if (value.kind !== "done") requests.current.delete(key);
      if (live) setAnswer({ key, value });
    });
    return () => {
      live = false;
    };
  }, [active, text, to, key, attempt, find]);

  const retry = useCallback(() => {
    setAnswer(null);
    setAttempt((count) => count + 1);
  }, []);

  const translation: TranslationView = answer?.key === key ? answer.value : LOADING;
  return { translation, retry, kept };
}
