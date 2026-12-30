import { minchoHeadings } from "@/components/fonts/mincho-headings";
import { RootDocument, rootViewport } from "@/components/root-document";

export const viewport = rootViewport;

export default function EsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RootDocument lang="es" headings={minchoHeadings.variable}>{children}</RootDocument>;
}
