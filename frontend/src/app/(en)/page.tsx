import type { Metadata } from "next";
import { AppEntryLink } from "@/features/auth";
import { LandingPage, landingMetadata } from "@/features/landing";

export const metadata: Metadata = landingMetadata("en");

export default function Page() {
  return (
    <LandingPage
      locale="en"
      action={<AppEntryLink signIn="Sign in" openApp="Open app" />}
    />
  );
}
