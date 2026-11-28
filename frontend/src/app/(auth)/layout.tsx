import type { Metadata } from "next";
import { RootDocument, rootViewport } from "@/components/root-document";

export const metadata: Metadata = {
  title: "Sign in · Ippo",
  robots: { index: false },
};

export const viewport = rootViewport;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument lang="en">{children}</RootDocument>;
}
