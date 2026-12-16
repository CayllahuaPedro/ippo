import type { Metadata } from "next";
import { PrivacyPage, privacyMetadata } from "@/features/landing";

export const metadata: Metadata = privacyMetadata("es");

export default function Page() {
  return <PrivacyPage locale="es" />;
}
