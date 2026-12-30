import type { RenderToken } from "ippo-extension/core/annotate";
import { hiraganaToKatakana } from "ippo-extension/core/kana";
import type { Paragraph, Token, WordQuery } from "@/features/reader";
import { rubySegments } from "./ruby";
import { type WordSets, wordState } from "./word-state";

export const paragraphId = (index: number) => `p${index}`;

export function plainParagraph(index: number, text: string, pending = false): Paragraph {
  return {
    id: paragraphId(index),
    tokens: [{ id: "t0", segments: [{ base: text }], start: 0 }],
    plain: true,
    ...(pending && { pending }),
  };
}

function wordOf(token: RenderToken): WordQuery {
  return {
    surface: token.surface,
    basicForm: token.basicForm,
    ...(token.reading && { reading: hiraganaToKatakana(token.reading) }),
    ...(token.parts && { parts: token.parts }),
  };
}

export function analysedParagraph(index: number, tokens: RenderToken[], { known, deck }: WordSets): Paragraph {
  let start = 0;
  return {
    id: paragraphId(index),
    tokens: tokens.map((token, i): Token => {
      const at = start;
      start += token.surface.length;
      const itemId = token.item?.itemId;
      if (!itemId && token.name) {
        return { id: `t${i}`, segments: rubySegments(token.surface, token.ruby), name: true, word: wordOf(token), start: at };
      }
      if (!itemId) return { id: `t${i}`, segments: [{ base: token.surface }], start: at };
      return {
        id: `t${i}`,
        segments: rubySegments(token.surface, token.ruby),
        entryId: itemId,
        ...(token.partItems && { partEntryIds: token.partItems.map((part) => part.itemId) }),
        state: wordState(itemId, known, deck),
        word: wordOf(token),
        start: at,
      };
    }),
  };
}

export function paragraphIndexOf(tokenKey: string): number | null {
  const match = /^p(\d+)-/.exec(tokenKey);
  return match ? Number(match[1]) : null;
}
