import { buildRenderTokens, type RenderToken } from './annotate';
import { compoundCandidates, mergeCompounds } from './compounds';
import { EXPRESSION_POS, expressionCandidates, mergeExpressions } from './expressions';
import { isTrackable, type ItemQuery, type ItemRef } from './item';
import type { AnnotateResult, TokenQuery } from './messages';
import { mergeNames, nameCandidates, type NameCandidate } from './properNames';
import type { JpToken } from './tokenizer';

export interface AnalyzeDeps {
  tokenize(text: string): Promise<JpToken[]>;
  findCompounds(forms: string[]): Promise<Record<string, string>>;
  findExpressions(forms: string[]): Promise<Record<string, string>>;
  /** Absent where there is no names dictionary: names then stay as the tokenizer split them. */
  findNames?(candidates: NameCandidate[]): Promise<Record<string, string>>;
  annotate(tokens: TokenQuery[]): Promise<AnnotateResult>;
  baseReadings(token: JpToken): Promise<string[]>;
  resolveItems(queries: ItemQuery[]): Promise<(ItemRef | null)[]>;
}

async function findSafely(
  candidates: string[],
  find: (forms: string[]) => Promise<Record<string, string>>,
  kind: string,
): Promise<Record<string, string>> {
  if (candidates.length === 0) return {};
  try {
    return await find(candidates);
  } catch (error) {
    console.warn(`[ippo] ${kind} lookup failed, annotating unmerged`, error);
    return {};
  }
}

async function mergeKnownNames(tokens: JpToken[], deps: AnalyzeDeps): Promise<JpToken[]> {
  const candidates = nameCandidates(tokens);
  if (!deps.findNames || candidates.length === 0) return tokens;
  try {
    return mergeNames(tokens, await deps.findNames(candidates));
  } catch (error) {
    console.warn('[ippo] name lookup failed, annotating unmerged', error);
    return tokens;
  }
}

async function mergeLookups(tokens: JpToken[], deps: AnalyzeDeps): Promise<JpToken[]> {
  const named = await mergeKnownNames(tokens, deps);
  const compounds = mergeCompounds(
    named,
    await findSafely(compoundCandidates(named), deps.findCompounds, 'compound'),
  );
  return mergeExpressions(
    compounds,
    await findSafely(expressionCandidates(compounds), deps.findExpressions, 'expression'),
  );
}

interface ResolvedItems {
  items: (ItemRef | null)[];
  partItems: ItemRef[][];
}

const trackableParts = (token: JpToken): JpToken[] =>
  token.pos === EXPRESSION_POS ? (token.partTokens ?? []).filter(isTrackable) : [];

async function resolveTrackableItems(tokens: JpToken[], deps: AnalyzeDeps): Promise<ResolvedItems> {
  const targets = tokens.flatMap((token, index) => [
    ...(isTrackable(token) ? [{ token, index, isPart: false }] : []),
    ...trackableParts(token).map((part) => ({ token: part, index, isPart: true })),
  ]);
  const items: (ItemRef | null)[] = tokens.map(() => null);
  const partItems: ItemRef[][] = tokens.map(() => []);
  if (targets.length === 0) return { items, partItems };
  try {
    const queries = await Promise.all(
      targets.map(async ({ token }) => ({
        basicForm: token.basicForm,
        surface: token.surface,
        baseReadings: await deps.baseReadings(token),
      })),
    );
    const resolved = await deps.resolveItems(queries);
    targets.forEach(({ index, isPart }, i) => {
      const ref = resolved[i] ?? null;
      if (!isPart) items[index] = ref;
      else if (ref) partItems[index].push(ref);
    });
    return { items, partItems };
  } catch (error) {
    console.warn('[ippo] item resolution failed, annotating without ids', error);
    return { items: [], partItems: [] };
  }
}

export async function analyzeText(
  text: string,
  deps: AnalyzeDeps,
): Promise<RenderToken[]> {
  const tokens = await deps.tokenize(text);
  const merged = await mergeLookups(tokens, deps);
  const { accents } = await deps.annotate(
    merged.map((t) => ({
      basicForm: t.basicForm,
      surface: t.surface,
      reading: t.reading,
    })),
  );
  const { items, partItems } = await resolveTrackableItems(merged, deps);
  return buildRenderTokens(merged, accents, items, partItems);
}
