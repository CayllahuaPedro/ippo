import type { RenderToken } from "ippo-extension/core/annotate";
import { type RefObject, useCallback, useEffect, useMemo, useReducer } from "react";
import { type ReadSelection, resolveSelection, type ResolvedSelection, type TextRange } from "@/features/reader";
import { analysedParagraph, paragraphIndexOf, plainParagraph } from "../model/paragraphs";
import { type SelectionView, selectionReducer } from "../model/selection-state";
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

  // Resolved from the analysis and not from the marked paragraphs, so marking a word known does not look it up again.
  const selected = useMemo<SelectedText | null>(() => {
    if (!range || index === null || text === undefined) return null;
    const paragraph = words ? analysedParagraph(index, words, NO_WORDS) : plainParagraph(index, text);
    const resolved = resolveSelection(paragraph, range);
    return resolved.text ? { ...resolved, pending: !words && awaiting } : null;
  }, [range, index, text, words, awaiting]);

  const onRead = useCallback(
    (read: ReadSelection) => {
      dispatch({ type: "select", read });
      // Marking text not split into words rebuilds it, which would move the browser's selection.
      const at = read?.kind === "range" ? paragraphIndexOf(`${read.range.paragraph}-`) : null;
      if (at !== null && !tokens[at]) getSelection()?.removeAllRanges();
    },
    [tokens],
  );
  const selecting = useBrowserSelection(root, onRead);

  const tap = useCallback((tapped: TextRange) => dispatch({ type: "tap", range: tapped }), []);
  const show = useCallback((view: SelectionView) => dispatch({ type: "view", view }), []);
  const closeTutor = useCallback(() => dispatch({ type: "close-tutor" }), []);
  const clear = useCallback(() => {
    getSelection()?.removeAllRanges();
    dispatch({ type: "clear" });
  }, []);

  const clearable = state.kind === "too-long" || (state.kind === "text" && state.view !== "tutor");
  useEffect(() => {
    if (!clearable) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) clear();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [clearable, clear]);

  return {
    state,
    selected,
    tooLong: state.kind === "too-long" || selected?.tooLong === true,
    selecting,
    tap,
    show,
    closeTutor,
    clear,
  };
}
