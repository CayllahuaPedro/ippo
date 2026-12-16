import type { StreamingBlock, TutorAsk, TutorTurn } from "../types";

type HistoryMessage = { role: "learner" | "tutor"; text: string };

/** The backend's own limits on what it takes back as history. */
const MAX_MESSAGES = 20;
const MAX_TEXT = 8000;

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
  const kept = messages.slice(-MAX_MESSAGES);
  const first = kept.findIndex((message) => message.role === "learner");
  return first === -1 ? [] : kept.slice(first);
}

export function askBody(ask: TutorAsk): Record<string, unknown> {
  return {
    question: ask.question,
    focus_word: ask.focusWord ?? null,
    sentence: ask.sentence ?? null,
    level: ask.level,
    known_words: ask.knownWords,
    explain_in: ask.explainIn,
    history: recent(ask.history.map(historyMessage).filter((message) => message !== null)),
  };
}
