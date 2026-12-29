import type { StreamingBlock, TutorAsk, TutorTurn } from "../types";

type HistoryMessage = { role: "learner" | "tutor"; text: string };

/** The backend's own limits. */
const MAX_MESSAGES = 20;
const MAX_TEXT = 8000;
const MAX_HISTORY = 12_000;
const MAX_TITLE = 200;
const MAX_WORD = 100;

/** Half of a surrogate pair is not valid text, and the backend refuses it. */
function cut(text: string | undefined, max: number): string | null {
  return text?.slice(0, max).replace(/[\uD800-\uDBFF]$/, "") ?? null;
}

/** A finished answer goes back in the same JSON Lines the model wrote it in,
 *  so the history it reads matches the format it is asked to keep. */
function blockLine({ kind, text, japanese, gloss }: StreamingBlock): string {
  return kind === "prose" ? JSON.stringify({ kind, text }) : JSON.stringify({ kind, japanese, gloss });
}

function historyMessage(turn: TutorTurn): HistoryMessage | null {
  if (turn.role === "learner") return { role: "learner", text: turn.text };
  if (turn.blocks.length === 0 || turn.blocks.some((block) => !block.done)) return null;
  const text = turn.blocks.map(blockLine).join("\n");
  return text.length <= MAX_TEXT ? { role: "tutor", text } : null;
}

/** The most recent messages that fit, opening on the learner as a
 *  conversation must. */
function recent(messages: HistoryMessage[]): HistoryMessage[] {
  const kept: HistoryMessage[] = [];
  let size = 0;
  for (const message of messages.slice(-MAX_MESSAGES).reverse()) {
    size += message.text.length;
    if (size > MAX_HISTORY) break;
    kept.unshift(message);
  }
  const first = kept.findIndex((message) => message.role === "learner");
  return first === -1 ? [] : kept.slice(first);
}

export function askBody(ask: TutorAsk): Record<string, unknown> {
  return {
    question: ask.question,
    focus_word: cut(ask.focusWord, MAX_WORD),
    sentence: ask.sentence ?? null,
    book_title: cut(ask.bookTitle, MAX_TITLE),
    level: ask.level,
    known_words: ask.knownWords,
    explain_in: ask.explainIn,
    history: recent(ask.history.map(historyMessage).filter((message) => message !== null)),
  };
}
