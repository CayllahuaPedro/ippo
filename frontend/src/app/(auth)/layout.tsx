import type { Metadata } from "next";
import { roundedHeadings } from "@/components/fonts/rounded-headings";
import { RootDocument, rootViewport } from "@/components/root-document";

export const metadata: Metadata = {
  title: "Sign in · Ippo",
  robots: { index: false },
};

export const viewport = rootViewport;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument lang="en" headings={roundedHeadings.variable}>{children}</RootDocument>;
}
