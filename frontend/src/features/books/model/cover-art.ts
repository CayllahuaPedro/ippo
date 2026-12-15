export type CoverPalette = {
  name: string;
  top: string;
  bottom: string;
  ink: string;
  rule: string;
};

export type CoverArt = {
  palette: CoverPalette;
  orientation: "vertical" | "horizontal";
  titleSize: "lg" | "md" | "sm";
};

/* Cool, bookish grounds only: the app's palette refuses warm "Japan app" reds
   and creams, and a generated cover should still look like it belongs. */
export const COVER_PALETTES: CoverPalette[] = [
  { name: "indigo", top: "#2e2c72", bottom: "#1b1a4a", ink: "#f1efff", rule: "#a49bf6" },
  { name: "teal", top: "#22606b", bottom: "#143a42", ink: "#eefaf8", rule: "#7fd8d0" },
  { name: "slate", top: "#41557f", bottom: "#27344f", ink: "#f0f3fb", rule: "#b8c6ea" },
  { name: "pine", top: "#33604f", bottom: "#1c3b30", ink: "#eef6f1", rule: "#a9d3bf" },
  { name: "plum", top: "#5e3d72", bottom: "#3a244d", ink: "#f7eefc", rule: "#d6b8ee" },
  { name: "lilac", top: "#ece8fc", bottom: "#d6cff4", ink: "#1b1547", rule: "#6b5ce7" },
  { name: "mist", top: "#e6f1f2", bottom: "#cbe0e3", ink: "#143a42", rule: "#2f7d80" },
  { name: "paper", top: "#f0f1f6", bottom: "#d9dde8", ink: "#1b1547", rule: "#4b5165" },
];

const JAPANESE = /[぀-ヿ㐀-鿿豈-﫿]/;

/** FNV-1a: tiny, fast and well spread for short strings such as titles. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function titleSize(length: number): CoverArt["titleSize"] {
  if (length <= 4) return "lg";
  if (length <= 9) return "md";
  return "sm";
}

export function coverArt(title: string, author: string | null): CoverArt {
  const hash = hashString(`${title}\u0000${author ?? ""}`);
  return {
    palette: COVER_PALETTES[hash % COVER_PALETTES.length],
    orientation: JAPANESE.test(title) ? "vertical" : "horizontal",
    titleSize: titleSize(Array.from(title).length),
  };
}
