import { useRef, useState } from "react";
import { normalizeEmail } from "../model/email";
import { type JoinOptions, WaitlistClosedError, joinWaitlist } from "../model/waitlist";
import type { Locale } from "../types";

export type WaitlistStatus = "idle" | "invalid" | "submitting" | "done" | "closed" | "error";

type Join = (email: string, locale: Locale, options?: JoinOptions) => Promise<void>;

export function useWaitlistForm(locale: Locale, join: Join = joinWaitlist) {
  const [email, setEmail] = useState("");
  // Honeypot: hidden from people, so only bots ever fill it.
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<WaitlistStatus>("idle");
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    const normalized = normalizeEmail(email);
    if (!normalized) {
      setStatus("invalid");
      return;
    }
    submitting.current = true;
    setStatus("submitting");
    try {
      await (company ? join(normalized, locale, { company }) : join(normalized, locale));
      setStatus("done");
    } catch (error) {
      setStatus(error instanceof WaitlistClosedError ? "closed" : "error");
    } finally {
      submitting.current = false;
    }
  }

  return { email, setEmail, company, setCompany, status, submit };
}
