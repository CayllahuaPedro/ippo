import { useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { SignInClient, SignInStatus } from "../types";

export function useGoogleSignIn(client: SignInClient = authClient, origin?: string) {
  const [status, setStatus] = useState<SignInStatus>("idle");
  const inFlight = useRef(false);

  async function start() {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus("redirecting");
    const base = origin ?? window.location.origin;
    try {
      const { error } = await client.signIn.social({
        provider: "google",
        callbackURL: `${base}/reader`,
        errorCallbackURL: `${base}/sign-in`,
      });
      if (error) {
        inFlight.current = false;
        setStatus("failed");
      }
    } catch {
      inFlight.current = false;
      setStatus("failed");
    }
  }

  return { status, start };
}
