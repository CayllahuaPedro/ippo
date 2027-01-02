import { structuredData } from "../model/discovery";
import type { Locale } from "../types";

export function StructuredData({ locale }: { locale: Locale }) {
  // "<" is escaped so no text can close the script element.
  const json = JSON.stringify(structuredData(locale)).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
