import { Shippori_Mincho } from "next/font/google";

/* Public pages: a book face, for presence. */
export const minchoHeadings = Shippori_Mincho({
  subsets: ["latin"],
  weight: "500",
  variable: "--font-heading",
  display: "swap",
});
