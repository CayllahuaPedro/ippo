import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { engineProgress } from "../model/jp-engine";
import type { Channel } from "../model/progress-channel";
import {
  type AnalysisStatus,
  type EngineProgress,
  loaderView,
  SHOW_AFTER_MS,
  shouldShowLoader,
} from "../model/reader-loader";

type AnalysisProgress = {
  analysis: AnalysisStatus;
  analysed: number;
  paragraphs: number;
};

/** What the reader should say while words cannot be looked up yet. A dictionary
 *  installed by an earlier page is not this page's first time. */
export function useReaderLoader(
  progress: AnalysisProgress,
  channel: Channel<EngineProgress> = engineProgress,
) {
  const engine = useSyncExternalStore(channel.subscribe, channel.get, channel.get);
  const installing = useRef(false);
  if (engine.stage === "downloading" || engine.stage === "saving") installing.current = true;

  const view = loaderView({
    ...progress,
    engine: engine.stage === "ready" ? { stage: "ready", installed: installing.current } : engine,
  });

  const loading = view.status === "loading";
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    setWaited(false);
    if (!loading) return;
    const timer = setTimeout(() => setWaited(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  return { view, visible: shouldShowLoader(view, waited ? SHOW_AFTER_MS : 0) };
}

export type ReaderLoader = ReturnType<typeof useReaderLoader>;
