"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ReaderSettingsContext,
  type ReaderSettings,
} from "../hooks/use-reader-settings";
import {
  defaultSettings,
  readSettings,
  type ReaderSettingsValues,
  writeSettings,
} from "../model/settings-storage";

export function ReaderSettingsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState<ReaderSettingsValues>(defaultSettings);
  // Until storage has been read, the defaults above are placeholders; writing
  // them back would overwrite what the learner chose.
  const [loaded, setLoaded] = useState(false);

  // Read after mount rather than during render: the server has no localStorage,
  // so seeding state from it directly would break hydration.
  useEffect(() => {
    setSettings(readSettings());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    writeSettings(settings);
  }, [loaded, settings]);

  const setters = useMemo(() => {
    const set =
      <K extends keyof ReaderSettingsValues>(key: K) =>
      (next: ReaderSettingsValues[K]) =>
        setSettings((current) => ({ ...current, [key]: next }));
    return {
      setFurigana: set("furigana"),
      setMode: set("mode"),
      setTextSize: set("textSize"),
      setFont: set("font"),
      setExplainIn: set("explainIn"),
      setTranslateTo: set("translateTo"),
    };
  }, []);

  const value = useMemo<ReaderSettings>(() => ({ ...settings, ...setters }), [settings, setters]);

  return (
    <ReaderSettingsContext.Provider value={value}>
      {children}
    </ReaderSettingsContext.Provider>
  );
}
