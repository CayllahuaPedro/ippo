import type { StreamingBlock, TutorAsk, TutorTurn } from "../types";

type HistoryMessage = { role: "learner" | "tutor"; text: string };

/** A finished answer goes back in the same JSON Lines the model wrote it in,
 *  so the history it reads matches the format it is asked to keep. */
function blockLine({ kind, text, japanese, gloss }: StreamingBlock): string {
  return kind === "prose" ? JSON.stringify({ kind, text }) : JSON.stringify({ kind, japanese, gloss });
}

function historyMessage(turn: TutorTurn): HistoryMessage | null {
  if (turn.role === "learner") return { role: "learner", text: turn.text };
  if (turn.blocks.length === 0 || turn.blocks.some((block) => !block.done)) return null;
  return { role: "tutor", text: turn.blocks.map(blockLine).join("\n") };
}

export function askBody(ask: TutorAsk): Record<string, unknown> {
  return {
    question: ask.question,
    focus_word: ask.focusWord ?? null,
    sentence: ask.sentence ?? null,
    level: ask.level,
    known_words: ask.knownWords,
    explain_in: ask.explainIn,
    history: ask.history.map(historyMessage).filter((message) => message !== null),
  };
}
