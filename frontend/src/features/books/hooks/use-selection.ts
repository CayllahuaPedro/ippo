import type { RenderToken } from "ippo-extension/core/annotate";
import { type RefObject, useCallback, useEffect, useMemo, useReducer } from "react";
import { type ReadSelection, resolveSelection, type ResolvedSelection, type TextRange } from "@/features/reader";
import { analysedParagraph, paragraphIndexOf, plainParagraph } from "../model/paragraphs";
import { type SelectionView, selectionReducer, viewOf } from "../model/selection-state";
import { useBrowserSelection } from "./use-browser-selection";

export type SelectedText = ResolvedSelection & {
  /** The dictionary has not read this paragraph yet. */
  pending: boolean;
};

type SelectionSource = {
  root: RefObject<HTMLElement | null>;
  texts: string[] | null;
  tokens: (RenderToken[] | null)[];
  awaiting: boolean;
};

const NO_WORDS = { known: new Set<string>(), deck: new Set<string>() };

export function useSelection({ root, texts, tokens, awaiting }: SelectionSource) {
  const [state, dispatch] = useReducer(selectionReducer, { kind: "none" });

  const range = state.kind === "text" ? state.range : null;
  const index = range ? paragraphIndexOf(`${range.paragraph}-`) : null;
  const text = index === null ? undefined : texts?.[index];
  const words = index === null ? null : tokens[index];

  const pending = !words && awaiting;

  // Resolved from the analysis and not from the marked paragraphs, so marking a word known does not look it up again.
  const selected = useMemo<SelectedText | null>(() => {
    if (!range || index === null || text === undefined) return null;
    const paragraph = words ? analysedParagraph(index, words, NO_WORDS) : plainParagraph(index, text);
    const resolved = resolveSelection(paragraph, range);
    return resolved.text ? { ...resolved, pending } : null;
  }, [range, index, text, words, pending]);

  const onRead = useCallback(
    (read: ReadSelection) => {
      dispatch({ type: "select", read });
    },
    [],
  );
  const selecting = useBrowserSelection(root, onRead);

  const tap = useCallback((tapped: TextRange) => dispatch({ type: "tap", range: tapped }), []);
  const show = useCallback((view: SelectionView) => dispatch({ type: "view", view }), []);
  const closeTutor = useCallback(() => dispatch({ type: "close-tutor" }), []);
  const clear = useCallback(() => {
    getSelection()?.removeAllRanges();
    dispatch({ type: "clear" });
  }, []);
  const openTutor = useCallback((withText: boolean) => {
    if (!withText) getSelection()?.removeAllRanges();
    dispatch({ type: "open-tutor", withText });
  }, []);
  const dropText = useCallback(() => {
    getSelection()?.removeAllRanges();
    dispatch({ type: "drop-text" });
  }, []);

  const view = viewOf(state);
  const open = state.kind !== "none";
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // While Japanese is being typed, Escape belongs to the keyboard.
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (view === "tutor") closeTutor();
      else clear();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, view, clear, closeTutor]);

  return {
    state,
    view,
    selected,
    tooLong: state.kind === "too-long" || selected?.tooLong === true,
    selecting,
    tap,
    show,
    openTutor,
    closeTutor,
    dropText,
    clear,
  };
}
