import { z } from "zod";

export const rubySchema = z
  .array(z.object({ base: z.string().min(1).max(1000), reading: z.string().min(1).max(100).optional() }))
  .max(500);

export type RubySegment = z.infer<typeof rubySchema>[number];

/** Furigana is only worth keeping if it spells out this very sentence. */
export const rubyFor = (sentence: string, ruby: RubySegment[] | null): RubySegment[] | null =>
  ruby && sentence && ruby.map(({ base }) => base).join("") === sentence ? ruby : null;
