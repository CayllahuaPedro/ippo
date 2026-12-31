"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { streamTutor, TutorLimitError, turnId } from "../model/stream";
import { applyEvent } from "../model/apply-event";
import type { ConversationStore } from "../model/conversation-store";
import type { Conversation, ExplainLanguage, StreamingBlock, TutorEvent, TutorTurn } from "../types";

/** What a conversation is about: a book, and the text the learner chose in it, if any. */
export type TutorTopic = { bookId: string; bookTitle: string; sentence?: string; focusWord?: string };

/** Text to explain, and the word that led to it. */
export type ExplainTopic = TutorTopic & { sentence: string };

export type TutorChat = {
  turns: TutorTurn[];
  /** True from the moment a question is sent until its answer completes. */
  thinking: boolean;
  /** True only before the first event of the current answer arrives. */
  waiting: boolean;
  error: string | null;
  /** False when asking the same question again cannot help. */
  canRetry: boolean;
  /** Questions left today, once an answer has said so. */
  remaining: number | null;
  topic: TutorTopic | null;
  /** Shows the conversation already held about `topic`, or starts a new one. */
  explain: (topic: ExplainTopic) => void;
  /** A new conversation, with nothing asked yet. */
  compose: (topic: TutorTopic) => void;
  /** Lets go of the text a new conversation came with. */
  detach: () => void;
  /** Shows a kept conversation and makes it the current one. */
  open: (conversation: Conversation) => void;
  /** Lets go of a conversation deleted from the device, clearing it if it is the one shown. */
  forget: (id: string) => void;
  /** A follow-up within the current conversation. */
  send: (question: string) => void;
  retry: () => void;
  clear: () => void;
};

type Learner = { level: string; knownWords: number; explainIn: ExplainLanguage };

/** `shown` is the thread as it stood when the question was sent, the question included. */
type Question = { text: string; history: TutorTurn[]; shown: TutorTurn[]; topic: TutorTopic | null };

const aboutBook = ({ bookId, bookTitle }: TutorTopic): TutorTopic => ({ bookId, bookTitle });

type Current = { id: string; createdAt: number; explainIn: ExplainLanguage };

export const explainQuestion: Record<ExplainLanguage, string> = {
  es: "¿Qué significa esta oración y cómo funciona su gramática?",
  en: "What does this sentence mean, and how does its grammar work?",
};

export function useTutorChat(learner: Learner, store: ConversationStore | null): TutorChat {
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [topic, setTopic] = useState<TutorTopic | null>(null);
  const [thinking, setThinking] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(true);
  const [remaining, setRemaining] = useState<number | null>(null);

  const inFlight = useRef<AbortController | null>(null);
  const lastQuestion = useRef<Question | null>(null);
  const shownTurns = useRef<TutorTurn[]>([]);
  const current = useRef<Current | null>(null);
  const lookup = useRef(0);
  const { level, knownWords, explainIn } = learner;

  useEffect(() => {
    shownTurns.current = turns;
  }, [turns]);

  useEffect(
    () => () => {
      // A lookup that ends after the learner has left must not ask anything.
      lookup.current += 1;
      inFlight.current?.abort();
    },
    [],
  );

  const keep = useCallback(
    (about: TutorTopic, finished: TutorTurn[]) => {
      const conversation = current.current;
      if (!store || !conversation) return;
      store
        .save({ ...about, ...conversation, turns: finished, updatedAt: Date.now() })
        .catch(() => {});
    },
    [store],
  );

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
      let blocks: StreamingBlock[] = [];
      let counted = false;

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
            bookTitle: question.topic?.bookTitle,
            level,
            knownWords,
            explainIn,
            history: question.history,
          },
          controller.signal,
          (left) => {
            counted = true;
            setRemaining(left);
          },
        )) {
          if (controller.signal.aborted) return;
          setWaiting(false);
          blocks = applyEvent(blocks, event);
          absorb(event);
        }
        if (!controller.signal.aborted && question.topic) {
          keep(question.topic, [...question.shown, { id, role: "tutor", blocks }]);
        }
      } catch (cause) {
        if (controller.signal.aborted) return;
        // A half-written answer would sit above the retried one, and could be
        // sent back as history as if it were finished.
        setTurns((current) => current.filter((turn) => turn.id !== id));
        // A question that failed is given back.
        if (counted) setRemaining((left) => (left === null ? null : left + 1));
        setCanRetry(!(cause instanceof TutorLimitError));
        setError(cause instanceof Error ? cause.message : "The tutor didn't answer.");
      } finally {
        if (!controller.signal.aborted) {
          setThinking(false);
          setWaiting(false);
        }
      }
    },
    [level, knownWords, explainIn, keep],
  );

  const start = useCallback(
    (next: ExplainTopic) => {
      current.current = { id: crypto.randomUUID(), createdAt: Date.now(), explainIn };
      const text = explainQuestion[explainIn];
      const opening: TutorTurn[] = [{ id: turnId("learner"), role: "learner", text }];
      shownTurns.current = opening;
      setTopic(next);
      setTurns(opening);
      void ask({ text, history: [], shown: opening, topic: next });
    },
    [ask, explainIn],
  );

  const show = useCallback((conversation: Conversation) => {
    inFlight.current?.abort();
    lastQuestion.current = null;
    current.current = { id: conversation.id, createdAt: conversation.createdAt, explainIn: conversation.explainIn };
    const { bookId, bookTitle, sentence, focusWord } = conversation;
    shownTurns.current = conversation.turns;
    setTopic({ bookId, bookTitle, sentence, focusWord });
    setTurns(conversation.turns);
    setThinking(false);
    setWaiting(false);
    setError(null);
  }, []);

  const open = useCallback(
    (conversation: Conversation) => {
      lookup.current += 1;
      show(conversation);
    },
    [show],
  );

  const reset = useCallback((next: TutorTopic | null) => {
    lookup.current += 1;
    current.current = null;
    inFlight.current?.abort();
    lastQuestion.current = null;
    shownTurns.current = [];
    setTopic(next);
    setTurns([]);
    setThinking(false);
    setWaiting(false);
    setError(null);
  }, []);

  const explain = useCallback(
    (next: ExplainTopic) => {
      const same = topic?.bookId === next.bookId && topic.sentence === next.sentence;
      // Its answer may still be arriving, and so not be in the store yet.
      if (same && shownTurns.current.length > 0) return;

      reset(next);
      if (!store) return start(next);
      setThinking(true);
      setWaiting(true);
      const ticket = lookup.current;
      store.find(next.bookId, next.sentence).then(
        (found) => {
          if (ticket !== lookup.current) return;
          if (found) show(found);
          else start(next);
        },
        () => {
          if (ticket === lookup.current) start(next);
        },
      );
    },
    [topic, store, start, show, reset],
  );

  const send = useCallback(
    (question: string) => {
      const text = question.trim();
      if (!text || thinking) return;

      const history = shownTurns.current;
      current.current ??= { id: crypto.randomUUID(), createdAt: Date.now(), explainIn };
      const asked: TutorTurn[] = [...history, { id: turnId("learner"), role: "learner", text }];
      shownTurns.current = asked;
      setTurns(asked);
      void ask({ text, history, shown: asked, topic });
    },
    [ask, thinking, topic, explainIn],
  );

  const retry = useCallback(() => {
    const question = lastQuestion.current;
    if (!question || thinking) return;
    void ask(question);
  }, [ask, thinking]);

  const compose = reset;
  const clear = useCallback(() => reset(null), [reset]);

  const detach = useCallback(() => {
    if (shownTurns.current.length === 0) setTopic((about) => about && aboutBook(about));
  }, []);

  const forget = useCallback(
    (id: string) => {
      if (current.current?.id === id) reset(topic && aboutBook(topic));
    },
    [reset, topic],
  );

  return {
    turns,
    thinking,
    waiting,
    error,
    canRetry,
    remaining,
    topic,
    explain,
    compose,
    detach,
    open,
    forget,
    send,
    retry,
    clear,
  };
}
