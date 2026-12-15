import { Klee_One, Shippori_Mincho, Zen_Maru_Gothic } from "next/font/google";
import { cn } from "@/lib/cn";

/* Loaded by the reader page alone, and never preloaded: a Japanese face is
   sliced by unicode range, so the browser fetches only the slices a chosen
   face actually draws. Gothic is the app-wide face from the root layout. */
const mincho = Shippori_Mincho({
  weight: "400",
  variable: "--font-shippori-mincho",
  display: "swap",
  preload: false,
});

const rounded = Zen_Maru_Gothic({
  weight: "400",
  variable: "--font-zen-maru",
  display: "swap",
  preload: false,
});

const textbook = Klee_One({
  weight: "400",
  variable: "--font-klee-one",
  display: "swap",
  preload: false,
});

export const readerFontFaces = cn(mincho.variable, rounded.variable, textbook.variable);
