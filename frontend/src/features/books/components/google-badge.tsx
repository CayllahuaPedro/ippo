import Image, { type StaticImageData } from "next/image";
import color from "../assets/google-translate-color.svg";
import white from "../assets/google-translate-white.svg";

const size = { width: 176, height: 16, unoptimized: true };

/** Google asks for this next to every translation it makes, unaltered and linked. */
export function GoogleBadge() {
  return (
    <a
      href="https://translate.google.com"
      target="_blank"
      rel="noreferrer"
      aria-label="Powered by Google Translate"
      className="inline-flex flex-none py-1"
    >
      <Image {...size} src={color as StaticImageData} alt="" className="night:hidden" />
      <Image {...size} src={white as StaticImageData} alt="" className="hidden night:block" />
    </a>
  );
}
