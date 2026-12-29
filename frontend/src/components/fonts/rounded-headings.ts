import { Zen_Maru_Gothic } from "next/font/google";

/* The app and sign-in: a rounded face, friendlier for daily use. Kept apart from
   the mincho so a page preloads only the face it draws. */
export const roundedHeadings = Zen_Maru_Gothic({
  subsets: ["latin"],
  weight: "500",
  variable: "--font-heading",
  display: "swap",
});
