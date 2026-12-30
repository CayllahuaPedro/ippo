import { act, renderHook, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import type { Translation } from "../model/translate-client";
import { openTranslations } from "../model/translation-store";
import { useTranslation } from "./use-translation";

type Answer = (value: Translation) => void;

async function setUp({ stored = true } = {}) {
  const store = await openTranslations({ factory: new IDBFactory() });
  const answers = new Map<string, Answer>();
  const translate = vi.fn(
    (text: string, to: string) => new Promise<Translation>((resolve) => answers.set(`${to}:${text}`, resolve)),
  );
  const open = stored ? async () => store : () => Promise.reject(new Error("refused"));
  const view = renderHook((props) => useTranslation(props, translate, open), {
    initialProps: { text: "雨", to: "es", active: true } as { text: string | null; to: string; active: boolean },
  });
  const answer = (key: string, value: Translation) => act(async () => answers.get(key)!(value));
  return { store, translate, answer, ...view };
}

const done = (text: string): Translation => ({ kind: "done", text });

describe("useTranslation", () => {
  it("asks once for new text, shows it and keeps it", async () => {
    const { store, translate, answer, result } = await setUp();
    expect(result.current.translation).toEqual({ kind: "loading" });
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(1));

    await answer("es:雨", done("la lluvia"));

    expect(result.current.translation).toEqual(done("la lluvia"));
    await waitFor(async () => expect(await store.get("雨", "es")).toBe("la lluvia"));
  });

  it("shows a kept translation without asking", async () => {
    const { store, translate, result, rerender } = await setUp();
    await store.put("傘", "es", "el paraguas");

    rerender({ text: "傘", to: "es", active: true });

    await waitFor(() => expect(result.current.translation).toEqual(done("el paraguas")));
    expect(translate).not.toHaveBeenCalledWith("傘", "es");
  });

  it("does nothing until the view is open", async () => {
    const { translate, rerender } = await setUp();
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(1));
    rerender({ text: "傘", to: "es", active: false });
    await act(async () => {});
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it("never shows a late answer under other text or another language, but keeps it", async () => {
    const { store, translate, answer, result, rerender } = await setUp();
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(1));

    rerender({ text: "雨", to: "en", active: true });
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(2));
    await answer("es:雨", done("la lluvia"));

    expect(result.current.translation).toEqual({ kind: "loading" });
    await waitFor(async () => expect(await store.get("雨", "es")).toBe("la lluvia"));
    await answer("en:雨", done("rain"));
    expect(result.current.translation).toEqual(done("rain"));
  });

  it("asks once when the view is closed and opened again while loading", async () => {
    const { translate, answer, result, rerender } = await setUp();
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(1));

    rerender({ text: "雨", to: "es", active: false });
    rerender({ text: "雨", to: "es", active: true });
    await answer("es:雨", done("la lluvia"));

    await waitFor(() => expect(result.current.translation).toEqual(done("la lluvia")));
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it("does not keep a failure, and asks again on retry", async () => {
    const { store, translate, answer, result } = await setUp();
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(1));
    await answer("es:雨", { kind: "failed" });
    expect(result.current.translation).toEqual({ kind: "failed" });
    expect(await store.get("雨", "es")).toBeNull();

    act(() => result.current.retry());
    expect(result.current.translation).toEqual({ kind: "loading" });
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(2));
    await answer("es:雨", done("la lluvia"));
    expect(result.current.translation).toEqual(done("la lluvia"));
  });

  it("translates in a browser that refuses to keep anything", async () => {
    const { translate, answer, result } = await setUp({ stored: false });
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(1));
    await answer("es:雨", done("la lluvia"));
    expect(result.current.translation).toEqual(done("la lluvia"));
  });

  it("finds a kept translation for a card without ever asking for one", async () => {
    const { store, translate, result } = await setUp();
    await store.put("雨が降る。", "es", "Llueve.");
    await waitFor(() => expect(translate).toHaveBeenCalledTimes(1));

    expect(await result.current.kept("雨が降る。", "es")).toBe("Llueve.");
    expect(await result.current.kept("傘", "es")).toBeNull();
    expect(translate).toHaveBeenCalledTimes(1);
  });
});
