"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { streamTutor, turnId } from "../model/stream";
import { applyEvent } from "../model/apply-event";
import type { ExplainLanguage, TutorEvent, TutorTurn } from "../types";

/** What a conversation is about: one sentence, and the word that led to it. */
export type TutorTopic = { sentence: string; focusWord?: string };

export type TutorChat = {
  turns: TutorTurn[];
  /** True from the moment a question is sent until its answer completes. */
  thinking: boolean;
  /** True only before the first event of the current answer arrives. */
  waiting: boolean;
  error: string | null;
  topic: TutorTopic | null;
  /** Starts a new conversation about `topic`, dropping any earlier one. */
  explain: (topic: TutorTopic) => void;
  /** A follow-up within the current conversation. */
  send: (question: string) => void;
  retry: () => void;
  clear: () => void;
};

type Learner = { level: string; knownWords: number; explainIn: ExplainLanguage };

type Question = { text: string; history: TutorTurn[]; topic: TutorTopic | null };

export const explainQuestion: Record<ExplainLanguage, string> = {
  es: "¿Qué significa esta oración y cómo funciona su gramática?",
  en: "What does this sentence mean, and how does its grammar work?",
};

export function useTutorChat(learner: Learner): TutorChat {
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [topic, setTopic] = useState<TutorTopic | null>(null);
  const [thinking, setThinking] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inFlight = useRef<AbortController | null>(null);
  const lastQuestion = useRef<Question | null>(null);
  const shownTurns = useRef<TutorTurn[]>([]);
  const { level, knownWords, explainIn } = learner;

  useEffect(() => {
    shownTurns.current = turns;
  }, [turns]);

  useEffect(() => () => inFlight.current?.abort(), []);

  const ask = useCallback(
    async (question: Question) => {
      // Only the newest question may write into the thread; an answer the
      // learner has moved on from is cancelled rather than left to land.
      inFlight.current?.abort();
      const controller = new AbortController();
      inFlight.current = controller;
      lastQuestion.current = question;

      setError(null);
      setThinking(true);
      setWaiting(true);

      const id = turnId("tutor");

      // The updater decides from the state it is handed, never from a variable
      // captured out here: React runs it later, by which time such a variable
      // has already moved on and every event lands in the wrong branch.
      const absorb = (event: TutorEvent) => {
        setTurns((current) => {
          const last = current.at(-1);
          if (last?.id === id && last.role === "tutor") {
            return [...current.slice(0, -1), { ...last, blocks: applyEvent(last.blocks, event) }];
          }
          return [...current, { id, role: "tutor", blocks: applyEvent([], event) }];
        });
      };

      try {
        for await (const event of streamTutor(
          {
            question: question.text,
            sentence: question.topic?.sentence,
            focusWord: question.topic?.focusWord,
            level,
            knownWords,
            explainIn,
            history: question.history,
          },
          controller.signal,
        )) {
          if (controller.signal.aborted) return;
          setWaiting(false);
          absorb(event);
        }
      } catch (cause) {
        if (controller.signal.aborted) return;
        // A half-written answer would sit above the retried one, and could be
        // sent back as history as if it were finished.
        setTurns((current) => current.filter((turn) => turn.id !== id));
        setError(cause instanceof Error ? cause.message : "The tutor didn't answer.");
      } finally {
        if (!controller.signal.aborted) {
          setThinking(false);
          setWaiting(false);
        }
      }
    },
    [level, knownWords, explainIn],
  );

  const explain = useCallback(
    (next: TutorTopic) => {
      const text = explainQuestion[explainIn];
      const opening: TutorTurn[] = [{ id: turnId("learner"), role: "learner", text }];
      shownTurns.current = opening;
      setTopic(next);
      setTurns(opening);
      void ask({ text, history: [], topic: next });
    },
    [ask, explainIn],
  );

  const send = useCallback(
    (question: string) => {
      const text = question.trim();
      if (!text || thinking) return;

      const history = shownTurns.current;
      const asked: TutorTurn[] = [...history, { id: turnId("learner"), role: "learner", text }];
      shownTurns.current = asked;
      setTurns(asked);
      void ask({ text, history, topic });
    },
    [ask, thinking, topic],
  );

  const retry = useCallback(() => {
    const question = lastQuestion.current;
    if (!question || thinking) return;
    void ask(question);
  }, [ask, thinking]);

  const clear = useCallback(() => {
    inFlight.current?.abort();
    lastQuestion.current = null;
    shownTurns.current = [];
    setTopic(null);
    setTurns([]);
    setThinking(false);
    setWaiting(false);
    setError(null);
  }, []);

  return { turns, thinking, waiting, error, topic, explain, send, retry, clear };
}
