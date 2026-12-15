export type AnalysisStatus = "idle" | "loading" | "analysing" | "ready" | "failed";

export type EngineProgress =
  | { stage: "preparing" }
  | { stage: "downloading"; loaded: number; total: number | null }
  | { stage: "saving"; done: number; total: number }
  /** `installed`: the dictionary was downloaded and saved during this visit. */
  | { stage: "ready"; installed: boolean };

export type LoaderInput = {
  engine: EngineProgress;
  analysis: AnalysisStatus;
  analysed: number;
  paragraphs: number;
};

export type LoaderStage = "preparing" | "downloading" | "saving" | "analysing";

export type LoaderView = {
  status: "loading" | "ready" | "failed";
  stage: LoaderStage | null;
  label: string;
  fraction: number | null;
  /** Only the first visit downloads and saves the dictionary; later ones are quick. */
  firstTime: boolean;
};

export const SHOW_AFTER_MS = 1500;

const LABELS: Record<LoaderStage, string> = {
  preparing: "Getting the dictionary ready",
  downloading: "Downloading dictionary",
  saving: "Saving dictionary on this device",
  analysing: "Analyzing chapter",
};

const fractionOf = (done: number, total: number | null) =>
  total && total > 0 ? Math.min(1, Math.max(0, done / total)) : null;

function stageOf({ engine, analysis }: LoaderInput): LoaderStage {
  if (engine.stage === "ready") return "analysing";
  if (analysis === "analysing") return "analysing";
  return engine.stage;
}

function fractionFor(stage: LoaderStage, { engine, analysed, paragraphs }: LoaderInput): number | null {
  if (stage === "analysing") return fractionOf(analysed, paragraphs);
  if (engine.stage === "downloading") return fractionOf(engine.loaded, engine.total);
  if (engine.stage === "saving") return fractionOf(engine.done, engine.total);
  return null;
}

export function loaderView(input: LoaderInput): LoaderView {
  const { engine, analysis } = input;
  const firstTime =
    engine.stage === "downloading" ||
    engine.stage === "saving" ||
    (engine.stage === "ready" && engine.installed);

  if (analysis === "failed") return { status: "failed", stage: null, label: "", fraction: null, firstTime };
  if (analysis === "ready") return { status: "ready", stage: null, label: "", fraction: 1, firstTime };

  const stage = stageOf(input);
  return { status: "loading", stage, label: LABELS[stage], fraction: fractionFor(stage, input), firstTime };
}

export function shouldShowLoader(view: LoaderView, elapsedMs: number): boolean {
  return view.status === "loading" && (view.firstTime || elapsedMs >= SHOW_AFTER_MS);
}

const percent = (fraction: number | null) => (fraction === null ? "" : ` — ${Math.floor(fraction * 100)}%`);

export function pendingMessage(view: LoaderView): string {
  if (view.status === "failed") return "The dictionary could not load, so words cannot be looked up";
  if (view.stage === "analysing") return `Still analyzing this chapter${percent(view.fraction)}`;
  return `Dictionary still loading${percent(view.fraction)}`;
}
