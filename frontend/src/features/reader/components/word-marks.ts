import type { WordState } from "../types";

/** Word state reads from the underline's style, never from hue alone:
 *  unknown a thin faint rule, learning a dotted one, known none, selected a solid one over the tint. */
export const wordMark: Record<WordState, string> = {
  unknown: "underline decoration-accent/45 decoration-solid decoration-2 underline-offset-[0.32em]",
  known: "",
  learning:
    "underline decoration-accent decoration-dotted decoration-2 underline-offset-[0.32em]",
  selected:
    "bg-tint underline decoration-accent decoration-solid decoration-[3px] underline-offset-[0.32em]",
};
