import type { Metadata } from "next";
import { AppEntryLink } from "@/features/auth";
import { LandingPage, landingMetadata } from "@/features/landing";

export const metadata: Metadata = landingMetadata("es");

export default function Page() {
  return (
    <LandingPage
      locale="es"
      action={<AppEntryLink signIn="Iniciar sesión" openApp="Abrir la app" />}
    />
  );
}
