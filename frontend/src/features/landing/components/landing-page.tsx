import type { ReactNode } from "react";
import { copy as allCopy } from "../model/copy";
import type { Locale } from "../types";
import { ClosingSection } from "./closing-section";
import { Hero } from "./hero";
import { HelpsSection } from "./helps-section";
import { LandingFooter } from "./landing-footer";
import { LandingHeader } from "./landing-header";
import { MethodSection } from "./method-section";
import { StatusSection } from "./status-section";
import { StructuredData } from "./structured-data";

export function LandingPage({
  locale,
  action,
}: {
  locale: Locale;
  action?: ReactNode;
}) {
  const copy = allCopy[locale];

  return (
    <div className="min-h-svh bg-ground text-ink">
      <StructuredData locale={locale} />
      <LandingHeader locale={locale} copy={copy.switcher} action={action} />
      <main className="mx-auto w-full max-w-[1080px] px-4 sm:px-8 lg:px-12">
        <Hero locale={locale} copy={copy} />
        <MethodSection copy={copy.method} />
        <HelpsSection locale={locale} copy={copy.helps} snippets={copy.snippets} />
        <StatusSection copy={copy.status} />
        <ClosingSection locale={locale} copy={copy} />
      </main>
      <div className="mx-auto w-full max-w-[1080px] px-4 sm:px-8 lg:px-12">
        <LandingFooter locale={locale} copy={copy} />
      </div>
    </div>
  );
}
