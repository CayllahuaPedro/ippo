import type { ReactNode } from "react";
import Link from "next/link";
import { IppoMark } from "@/components/ui/ippo-mark";
import { homePaths, type LocalePaths } from "../model/paths";
import type { LandingCopy, Locale } from "../types";
import { LanguageSwitcher } from "./language-switcher";

type LandingHeaderProps = {
  locale: Locale;
  copy: LandingCopy["switcher"];
  action?: ReactNode;
  /** Where the language switcher points; the landing itself by default. */
  hrefs?: LocalePaths;
  /** Make the wordmark a link home, for pages other than the landing. */
  linkHome?: boolean;
};

export function LandingHeader({ locale, copy, action, hrefs, linkHome = false }: LandingHeaderProps) {
  const mark = (
    <>
      <IppoMark className="size-6" />
      Ippo
    </>
  );
  return (
    <header className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-4 sm:px-8 lg:px-12">
      {linkHome ? (
        <Link
          href={homePaths[locale]}
          className="flex items-center gap-2 text-[19px] font-medium text-ink no-underline"
        >
          {mark}
        </Link>
      ) : (
        <span className="flex items-center gap-2 text-[19px] font-medium text-ink">{mark}</span>
      )}
      <div className="flex items-center gap-4">
        <LanguageSwitcher locale={locale} label={copy.label} hrefs={hrefs} />
        {action}
      </div>
    </header>
  );
}
