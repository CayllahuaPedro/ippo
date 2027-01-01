import type { Conversation, TutorTurn } from "../types";

function turnText(turn: TutorTurn): string[] {
  if (turn.role === "learner") return [turn.text];
  return turn.blocks.flatMap((block) => [block.text, block.japanese, block.gloss].filter((t) => t !== undefined));
}

function searchable(conversation: Conversation): string {
  return [conversation.sentence ?? "", conversation.focusWord ?? "", ...conversation.turns.flatMap(turnText)]
    .join("\n")
    .toLowerCase();
}

export function searchConversations(conversations: Conversation[], query: string): Conversation[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return conversations;
  return conversations.filter((conversation) => searchable(conversation).includes(needle));
}
