import { waitText } from "@/lib/wait";
import { askBody } from "./ask-body";
import { frames } from "./sse";
import type { TutorAsk, TutorEvent } from "../types";

/* The one seam between the tutor UI and a real model. Without
 * NEXT_PUBLIC_TUTOR_API there is no tutor at all, and `tutorAvailable` says so
 * so the UI can leave the entry point out. */

const API = process.env.NEXT_PUBLIC_TUTOR_API;

export const tutorAvailable = Boolean(API);

const REMAINING_HEADER = "x-tutor-remaining";

const EVENT_TYPES = new Set(["start", "delta", "end", "drop"]);

/** The day's questions are used up, so asking again now cannot help. */
export class TutorLimitError extends Error {
  constructor(retryAfter?: number) {
    super(
      `You've used today's 50 questions. You can ask again ${retryAfter === undefined ? "later" : waitText(retryAfter)}.`,
    );
  }
}

async function* streamFromBackend(
  ask: TutorAsk,
  signal?: AbortSignal,
  onRemaining?: (questions: number) => void,
): AsyncGenerator<TutorEvent> {
  let response: Response;
  try {
    response = await fetch(`${API}/tutor`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify(askBody(ask)),
    });
  } catch (cause) {
    // An aborted request is the app's own doing and must stay distinguishable
    // from a tutor that genuinely cannot be reached.
    if (signal?.aborted) throw cause;
    throw new Error("Can't reach the tutor. Check that the API is running.");
  }

  if (response.status === 401) throw new Error("Sign in to ask the tutor.");

  if (response.status === 429) {
    const { retryAfter } = await response
      .json()
      .then((payload: { retryAfter?: number }) => payload)
      .catch((): { retryAfter?: number } => ({}));
    throw new TutorLimitError(retryAfter);
  }

  if (!response.ok || !response.body) {
    const detail = await response
      .json()
      .then((payload: { detail?: unknown }) => (typeof payload.detail === "string" ? payload.detail : null))
      .catch(() => null);
    throw new Error(detail ?? `The tutor is unreachable (${response.status}).`);
  }

  const remaining = response.headers.get(REMAINING_HEADER);
  if (remaining !== null) onRemaining?.(Number(remaining));

  for await (const [event, data] of frames(response.body, signal)) {
    if (event === "done") return;
    if (event === "error") {
      throw new Error(
        (JSON.parse(data) as { message?: string }).message ??
          "The tutor stopped answering.",
      );
    }
    if (EVENT_TYPES.has(event)) yield JSON.parse(data) as TutorEvent;
  }
  if (!signal?.aborted) throw new Error("The tutor stopped answering.");
}

export function streamTutor(
  ask: TutorAsk,
  signal?: AbortSignal,
  onRemaining?: (questions: number) => void,
): AsyncGenerator<TutorEvent> {
  return streamFromBackend(ask, signal, onRemaining);
}

export function turnId(role: "learner" | "tutor"): string {
  return `${role}-${crypto.randomUUID()}`;
}
