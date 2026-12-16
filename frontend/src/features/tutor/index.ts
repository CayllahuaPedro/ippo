/** Public surface of the tutor feature. Nothing outside it should reach past
 *  this file into `model/`, `hooks/` or `components/`. */

export { TutorPanel } from "./components/tutor-panel";
export { TutorRail } from "./components/tutor-rail";
export { type TutorChat, type TutorTopic, useTutorChat } from "./hooks/use-tutor-chat";
export { TutorTurn as TutorTurnView } from "./components/tutor-turn";
export { tutorAvailable } from "./model/stream";
export { tutorSuggestions, tutorThread } from "./fixtures";
export type {
  ExplainLanguage,
  StreamingBlock,
  TutorAsk,
  TutorBlock,
  TutorEvent,
  TutorTurn,
} from "./types";
export { settled } from "./types";
