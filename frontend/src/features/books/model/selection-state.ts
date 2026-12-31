import type { ReadSelection, TextRange } from "@/features/reader";

export type SelectionView = "bar" | "look-up" | "translate" | "tutor";

export type SelectionState =
  | { kind: "none" }
  | { kind: "too-long" }
  /** The tutor, open with no text. */
  | { kind: "tutor" }
  | { kind: "text"; range: TextRange; tapped: boolean; view: SelectionView };

export type SelectionAction =
  | { type: "select"; read: ReadSelection }
  | { type: "tap"; range: TextRange }
  | { type: "view"; view: SelectionView }
  | { type: "open-tutor"; withText: boolean }
  | { type: "close-tutor" }
  | { type: "drop-text" }
  | { type: "clear" };

export function viewOf(state: SelectionState): SelectionView | null {
  if (state.kind === "tutor") return "tutor";
  return state.kind === "text" ? state.view : null;
}

const sameRange = (a: TextRange, b: TextRange) =>
  a.paragraph === b.paragraph && a.start === b.start && a.end === b.end;

export function selectionReducer(state: SelectionState, action: SelectionAction): SelectionState {
  switch (action.type) {
    case "select": {
      const { read } = action;
      if (!read) return state;
      if (read.kind === "too-long") return read;
      if (state.kind === "text" && sameRange(state.range, read.range)) return state;
      return { kind: "text", range: read.range, tapped: false, view: "bar" };
    }
    case "tap":
      return { kind: "text", range: action.range, tapped: true, view: "look-up" };
    case "view":
      return state.kind === "text" ? { ...state, view: action.view } : state;
    case "open-tutor":
      return state.kind === "text" && action.withText ? { ...state, view: "tutor" } : { kind: "tutor" };
    case "drop-text":
      return viewOf(state) === "tutor" ? { kind: "tutor" } : { kind: "none" };
    case "close-tutor":
      if (state.kind === "tutor") return { kind: "none" };
      return state.kind === "text" && state.view === "tutor" ? { ...state, view: "bar" } : state;
    case "clear":
      return { kind: "none" };
  }
}
