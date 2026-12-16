import Link from "next/link";
import { privacyPaths, type LocalePaths } from "../model/paths";
import type { LandingCopy, Locale } from "../types";
import { LanguageSwitcher } from "./language-switcher";

type LandingFooterProps = { locale: Locale; copy: LandingCopy; hrefs?: LocalePaths };

export function LandingFooter({ locale, copy, hrefs }: LandingFooterProps) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-7 pb-10 text-[14px] text-faint">
      <p>
        Ippo ·{" "}
        <a href={copy.footer.repoUrl} className="text-faint underline hover:text-ink">
          {copy.footer.openSource}
        </a>{" "}
        ·{" "}
        <Link href={privacyPaths[locale]} className="text-faint underline hover:text-ink">
          {copy.footer.privacy}
        </Link>
      </p>
      <LanguageSwitcher locale={locale} label={copy.switcher.footerLabel} hrefs={hrefs} />
    </footer>
  );
}
