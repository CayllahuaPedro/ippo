import type { ReadSelection, TextRange } from "@/features/reader";

export type SelectionView = "bar" | "look-up" | "translate" | "tutor";

export type SelectionState =
  | { kind: "none" }
  | { kind: "too-long" }
  | { kind: "text"; range: TextRange; tapped: boolean; view: SelectionView };

export type SelectionAction =
  | { type: "select"; read: ReadSelection }
  | { type: "tap"; range: TextRange }
  | { type: "view"; view: SelectionView }
  | { type: "close-tutor" }
  | { type: "clear" };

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
    case "close-tutor":
      return state.kind === "text" && state.view === "tutor" ? { ...state, view: "bar" } : state;
    case "clear":
      return { kind: "none" };
  }
}
