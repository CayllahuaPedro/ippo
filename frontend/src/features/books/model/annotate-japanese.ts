import type { Segment } from "@/features/reader";
import { loadJpEngine } from "./jp-engine";
import { rubySegments } from "./ruby";

/** The reader's own tokenizer, lent to the tutor so its answers carry the same
 *  readings the book does. */
export async function annotateJapanese(text: string): Promise<Segment[]> {
  const engine = await loadJpEngine();
  const tokens = await engine.analyze(text);
  return tokens.flatMap((token) => rubySegments(token.surface, token.ruby));
}
