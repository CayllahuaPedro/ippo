/** Public surface of the tutor feature. Nothing outside it should reach past
 *  this file into `model/`, `hooks/` or `components/`. */

export { TutorButton } from "./components/tutor-button";
export { TutorPanel } from "./components/tutor-panel";
export { TutorWindow } from "./components/tutor-window";
export { type ExplainTopic, type TutorChat, type TutorTopic, useTutorChat } from "./hooks/use-tutor-chat";
export { useConversationStore } from "./hooks/use-conversation-store";
export type { ConversationStore } from "./model/conversation-store";
export { TutorTurn as TutorTurnView } from "./components/tutor-turn";
export { tutorAvailable } from "./model/stream";
export type { Annotate } from "./model/furigana";
export { FuriganaContext as TutorFurigana } from "./model/furigana-context";
export type {
  Conversation,
  ExplainLanguage,
  StreamingBlock,
  TutorAsk,
  TutorBlock,
  TutorEvent,
  TutorTurn,
} from "./types";
export { settled } from "./types";
