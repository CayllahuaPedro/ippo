"use client";

import { createContext } from "react";
import type { Annotate } from "./furigana";

export const FuriganaContext = createContext<Annotate | null>(null);
