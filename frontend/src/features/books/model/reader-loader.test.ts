import { describe, expect, it } from "vitest";
import {
  type LoaderInput,
  loaderView,
  pendingMessage,
  SHOW_AFTER_MS,
  shouldShowLoader,
} from "./reader-loader";

const input = (patch: Partial<LoaderInput> = {}): LoaderInput => ({
  engine: { stage: "preparing" },
  analysis: "loading",
  analysed: 0,
  paragraphs: 10,
  ...patch,
});

describe("loaderView", () => {
  it("prepares without a measurable fraction before anything is known", () => {
    expect(loaderView(input())).toEqual({
      status: "loading",
      stage: "preparing",
      label: "Getting the dictionary ready",
      fraction: null,
      firstTime: false,
    });
  });

  it("measures the download against its total, as a first-time step", () => {
    const view = loaderView(input({ engine: { stage: "downloading", loaded: 25, total: 100 } }));
    expect(view).toMatchObject({
      stage: "downloading",
      label: "Downloading dictionary",
      fraction: 0.25,
      firstTime: true,
    });
  });

  it("cannot measure a download of unknown size", () => {
    expect(
      loaderView(input({ engine: { stage: "downloading", loaded: 25, total: null } })).fraction,
    ).toBeNull();
  });

  it("measures saving by rows written", () => {
    const view = loaderView(input({ engine: { stage: "saving", done: 30, total: 120 } }));
    expect(view).toMatchObject({
      stage: "saving",
      label: "Saving dictionary on this device",
      fraction: 0.25,
    });
  });

  it("measures analysis by paragraphs once the dictionary is ready", () => {
    const view = loaderView(
      input({
        engine: { stage: "ready", installed: false },
        analysis: "analysing",
        analysed: 4,
        paragraphs: 10,
      }),
    );
    expect(view).toMatchObject({
      status: "loading",
      stage: "analysing",
      label: "Analyzing chapter",
      fraction: 0.4,
    });
    expect(view.firstTime).toBe(false);
  });

  it("keeps a fresh install's analysis marked as first time", () => {
    const view = loaderView(input({ engine: { stage: "ready", installed: true }, analysis: "analysing" }));
    expect(view.firstTime).toBe(true);
  });

  it("is ready once every paragraph is analysed", () => {
    const view = loaderView(
      input({ engine: { stage: "ready", installed: true }, analysis: "ready", analysed: 10, paragraphs: 10 }),
    );
    expect(view.status).toBe("ready");
  });

  it("fails when the analysis fails", () => {
    expect(loaderView(input({ analysis: "failed" })).status).toBe("failed");
  });

  it("clamps fractions into 0 to 1", () => {
    expect(loaderView(input({ engine: { stage: "downloading", loaded: 130, total: 100 } })).fraction).toBe(1);
  });
});

describe("shouldShowLoader", () => {
  const firstTime = loaderView(input({ engine: { stage: "downloading", loaded: 0, total: 10 } }));
  const quick = loaderView(input());

  it("shows a first-time install at once", () => {
    expect(shouldShowLoader(firstTime, 0)).toBe(true);
  });

  it("holds back a routine load so it does not flash", () => {
    expect(shouldShowLoader(quick, SHOW_AFTER_MS - 1)).toBe(false);
    expect(shouldShowLoader(quick, SHOW_AFTER_MS)).toBe(true);
  });

  it("hides once ready", () => {
    expect(shouldShowLoader({ ...firstTime, status: "ready" }, 10_000)).toBe(false);
  });
});

describe("pendingMessage", () => {
  it("tells a reader tapping too early how far the dictionary has got", () => {
    const view = loaderView(input({ engine: { stage: "saving", done: 42, total: 100 } }));
    expect(pendingMessage(view)).toBe("Dictionary still loading — 42%");
  });

  it("leaves out the percent when it is unknown", () => {
    expect(pendingMessage(loaderView(input()))).toBe("Dictionary still loading");
  });

  it("says the chapter is still being analysed once the dictionary is in", () => {
    const view = loaderView(
      input({
        engine: { stage: "ready", installed: false },
        analysis: "analysing",
        analysed: 6,
        paragraphs: 10,
      }),
    );
    expect(pendingMessage(view)).toBe("Still analyzing this chapter — 60%");
  });

  it("explains that lookups are unavailable after a failure", () => {
    expect(pendingMessage(loaderView(input({ analysis: "failed" })))).toBe(
      "The dictionary could not load, so words cannot be looked up",
    );
  });
});
