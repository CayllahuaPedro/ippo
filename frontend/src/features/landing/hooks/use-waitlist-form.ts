import { useRef, useState } from "react";
import { normalizeEmail } from "../model/email";
import {
  type JoinOptions,
  WaitlistCaptchaError,
  WaitlistClosedError,
  joinWaitlist,
} from "../model/waitlist";
import type { Locale } from "../types";

export type WaitlistStatus = "idle" | "invalid" | "captcha" | "submitting" | "done" | "closed" | "error";

function failure(error: unknown): WaitlistStatus {
  if (error instanceof WaitlistClosedError) return "closed";
  if (error instanceof WaitlistCaptchaError) return "captcha";
  return "error";
}

type Join = (email: string, locale: Locale, options?: JoinOptions) => Promise<void>;

export function useWaitlistForm(locale: Locale, join: Join = joinWaitlist) {
  const [email, setEmail] = useState("");
  // Honeypot: hidden from people, so only bots ever fill it.
  const [company, setCompany] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  // Turnstile tokens work once, so every attempt asks the widget for a fresh one.
  const [captchaRound, setCaptchaRound] = useState(0);
  const [status, setStatus] = useState<WaitlistStatus>("idle");
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    const normalized = normalizeEmail(email);
    if (!normalized) {
      setStatus("invalid");
      return;
    }
    if (!captchaToken) {
      setStatus("captcha");
      return;
    }
    submitting.current = true;
    setStatus("submitting");
    try {
      await join(normalized, locale, { captchaToken, ...(company && { company }) });
      setStatus("done");
    } catch (error) {
      setStatus(failure(error));
    } finally {
      submitting.current = false;
      setCaptchaToken("");
      setCaptchaRound((round) => round + 1);
    }
  }

  return {
    email,
    setEmail,
    company,
    setCompany,
    setCaptchaToken,
    captchaRound,
    status,
    submit,
  };
}
