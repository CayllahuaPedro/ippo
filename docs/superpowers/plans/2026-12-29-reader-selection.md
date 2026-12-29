# Selection, Look up and Translate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a learner select any text in a book and look it up, translate it or ask the tutor about it, without losing the selection in between.

**Architecture:** A selection is a character range in one paragraph. Everything shown (whole words, highlight, entry, translation) is derived from that range and the current analysis, so it stays right when the analysis arrives late. One reducer holds the range and the open view. Translation goes through a new signed-in route in the Hono API to Google, and results are kept in IndexedDB.

**Tech Stack:** Next.js 15, React 19, Tailwind 4, Vitest with jsdom, Hono 4, zod 4, Google Cloud Translation Basic v2.

**Spec:** `docs/superpowers/specs/2026-12-28-reader-selection-design.md`. This plan covers its second pull request. The floating tutor, free questions and the buttons that lead from the tutor back to the other views are the third.

**Visual reference:** <https://claude.ai/artifact/Xn7p9i24cnYy9j7Dk5tyS6>. The spec wins where they differ.

## Global Constraints

- A selection holds at most 300 characters, after growing to whole words, within one paragraph. Otherwise the reader says "Select less text."
- 200 translations per learner, over 24 hours from their first one. Failed requests are not counted. A saved translation makes no request.
- `POST /api/translate` takes `{ text, to }`: `text` from 1 to 300 characters, `to` from the fixed list. The source is always `ja`.
- Error codes: `rate_limited` (429, with `retryAfter` in seconds), `budget_exhausted` (503), `unavailable` (502 or 503), `invalid` (400).
- `GOOGLE_TRANSLATE_API_KEY` stays on the server and is never logged or returned.
- Google's badge, linked to <https://translate.google.com>, appears with every translation.
- `PassageText` and `WordEntry` also serve the landing demo, which must not change.
- UI copy, code and commits in English. Conventional commits, no attribution lines. Hooks in `.ts` files. No backticks for conditional Tailwind classes. No comments that repeat the code.
- Work in `~/projects/ippo-worktrees/reader-selection`, branch `feat/reader-selection`.

## Review Focus

1. The learner selects text before the page is analysed: the selection stays, and the entry appears when the analysis arrives. (Task 4)
2. The learner changes language or selection while a translation is loading: the late answer never appears under the wrong text. (Task 5)
3. A drag that ends on a word also fires a click: the word's entry must not replace the selection. (Task 3)
4. A drag that starts or ends on furigana, or a triple click that ends at the start of the next paragraph: the text is right and is not refused. (Task 2)
5. A phone's native selection handles are still moving: the bar follows the final text and does not flicker. (Tasks 4 and 7)

## To confirm before Task 1

These could not be checked while writing: Google's documentation pages were blocked by this session's permissions.

- How to pass the API key in a header instead of the URL
- The status and `reason` Google returns for a used-up daily quota, compared with a per-minute one
- The badge's image file and the exact statement to put in the README

Read `docs.cloud.google.com/translate/docs/reference/rest/v2/translate`, `/translate/quotas` and `/translate/attribution`. If a page contradicts this plan, the page wins.

---

### Task 1: Translate through the API

**Files:**
- Create: `api/src/translator.ts`, `api/src/translate-languages.ts`, `api/src/routes/translate.ts`, `api/scripts/translate-languages.ts`
- Modify: `api/src/app.ts`, `api/src/env.ts`, `api/src/runtime.ts`, `api/package.json` (export `./translate-languages`), `api/tests/support.ts`
- Test: `api/tests/translator.test.ts`, `api/tests/translate.test.ts`, `api/tests/env.unit.test.ts`

**Interfaces:**
- Consumes: `consume`, `refund`, `pruneRateLimits` from `rate-limit.ts`
- Produces:
  - `TRANSLATE_LANGUAGES: readonly [string, ...string[]]`, every target code Google offers except `ja`
  - `type Translate = (text: string, to: string) => Promise<{ translation: string } | { error: "budget_exhausted" | "unavailable" }>`
  - `googleTranslator(apiKey: string, send?: typeof fetch): Translate`
  - `translateRoutes({ auth, db, now, translate })`; without `translate`, 503 `unavailable`
  - `TRANSLATE_DAILY: Limit = { max: 200, windowMs: 86_400_000 }`, key `translate:<userId>`

- [ ] **Step 1: Generate the language list.** `api/scripts/translate-languages.ts` reads the key from the environment, asks Google for its languages and writes the sorted codes to `translate-languages.ts`. Pedro runs it, because it needs his key.
- [ ] **Step 2: Write the failing translator tests**, with a fake `send`:
  - sends `q`, `source: "ja"`, `target` and `format: "text"`; the URL does not contain the key
  - returns the translated text
  - a used-up daily quota gives `budget_exhausted`; a per-minute quota, a rejected key, a 500, a malformed body, a network failure and a 10-second timeout give `unavailable`
- [ ] **Step 3: Write the failing route tests:**
  - 401 signed out; 400 for empty text, 301 characters, `to: "ja"` and `to: "xx"`, without calling Google or counting
  - 200 with `{ translation }`; surrounding spaces are trimmed first
  - translation 201 in a day gives 429 with `retryAfter: 86400`; another learner still gets 200
  - after a failed translation, the count has not moved
  - 503 `unavailable` when no key is configured
- [ ] **Step 4: Run** `bun test tests/translator.test.ts tests/translate.test.ts`. Expected: FAIL.
- [ ] **Step 5: Implement.** Order in the route: session, configured, validation, prune, consume, Google, refund on error. Map `budget_exhausted` to 503 and `unavailable` to 502.
- [ ] **Step 6: Run** the full API suite and `bun run typecheck`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(api): translate Japanese text with a daily limit`.

### Task 2: Turn a browser selection into text

**Files:**
- Create: `frontend/src/features/reader/model/text-selection.ts`, `frontend/src/features/reader/model/read-selection.ts`
- Test: `text-selection.test.ts`, `read-selection.test.ts` beside them

**Interfaces:**
- Produces, all exported from `@/features/reader`:

```ts
type TextRange = { paragraph: string; start: number; end: number };
type ReadSelection = { kind: "range"; range: TextRange } | { kind: "too-long" } | null;
type ResolvedSelection = {
  text: string;        // grown to whole words
  raw: string;         // exactly what was selected
  range: TextRange;    // grown
  tokens: Token[];     // the words inside it
  tooLong: boolean;
};

const MAX_SELECTION = 300;
function readSelection(root: Element, selection: Selection | null): ReadSelection;
function resolveSelection(paragraph: Paragraph, range: TextRange): ResolvedSelection;
```

- [ ] **Step 1: Write the failing `resolveSelection` tests:**
  - 本 inside 古本 gives text 古本 and raw 本
  - a selection across 古本 and 屋 gives 古本屋 with both tokens
  - spaces and line breaks at either end are left out
  - a paragraph with `pending` keeps the exact range
  - 300 characters pass; growing to 301 gives `tooLong`
- [ ] **Step 2: Write the failing `readSelection` tests** on real DOM ranges:
  - offsets ignore `<rt>`, also when the range starts or ends inside one
  - a backwards drag gives the same range
  - a range ending at offset 0 of the next paragraph counts as one paragraph
  - two paragraphs give `too-long`; a collapsed range, and one outside `root`, give `null`
- [ ] **Step 3: Run** `bunx vitest run src/features/reader/model`. Expected: FAIL.
- [ ] **Step 4: Implement**, finding paragraphs by `data-paragraph`. Run again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(reader): turn a text selection into words`.

### Task 3: Text that can be selected and stays marked

**Files:**
- Modify: `frontend/src/features/reader/components/passage-text.tsx`, `components/word-marks.ts`, `frontend/src/app/globals.css`
- Test: `passage-text.test.tsx`

**Interfaces:**
- Consumes: `TextRange`
- Produces: optional `PassageText` prop `selection?: TextRange | null`. `selectedTokenId` and `onSelect` keep working as today.

- [ ] **Step 1: Write the failing tests:**
  - a word is a `span` with `role="button"` and `tabIndex` 0; Enter and Space select it, and Space does not scroll
  - every token inside `selection`, punctuation included, has `data-state="selected"`; the ones outside do not
  - in a paragraph not analysed yet, only the selected characters are marked
  - a click while the browser holds a non-empty selection does not call `onSelect`
  - the existing label and state tests still pass
- [ ] **Step 2: Run** `bunx vitest run src/features/reader`. Expected: FAIL.
- [ ] **Step 3: Implement.** The selected mark becomes a tint over the lower 76% of the line box and a 3px violet rule at its foot, so the furigana stays clear. `rt` gets `user-select: none`, and shows its reading inside a marked selection.
- [ ] **Step 4: Run** the reader and landing tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(reader): make words selectable and keep the selection marked`.

### Task 4: One selection, three actions, and Look up

**Files:**
- Create in `frontend/src/features/books/`: `model/selection-state.ts`, `hooks/use-selection.ts`, `hooks/use-lookup.ts`, `components/selection-panel.tsx`, `components/selection-tabs.tsx`, `components/look-up-view.tsx`
- Modify: `components/book-reader.tsx`, `hooks/use-word-entry.ts`, `frontend/src/features/reader/components/word-popup.tsx`, `model/popup-position.ts`
- Delete: `hooks/use-tutor-dock.ts` and its test, `components/explain-button.tsx` and its test
- Test: one beside each new file

**Interfaces:**
- Consumes: `readSelection`, `resolveSelection`, `JpEngine.lookup`, `TutorChat.explain`
- Produces:

```ts
type SelectionView = "bar" | "look-up" | "translate" | "tutor";
type SelectionState =
  | { kind: "none" }
  | { kind: "too-long" }
  | { kind: "text"; range: TextRange; tapped: boolean; view: SelectionView };
type SelectionAction =
  | { type: "select"; read: ReadSelection }
  | { type: "tap"; range: TextRange }
  | { type: "view"; view: SelectionView }
  | { type: "close-tutor" }
  | { type: "clear" };

type Lookup =
  | { kind: "waiting" }                                  // page not analysed yet
  | { kind: "loading" }
  | { kind: "entry"; entry: DictionaryEntry; only: string | null }
  | { kind: "words"; words: Token[] }
  | { kind: "none"; text: string };
```

- [ ] **Step 1: Write the failing reducer tests:** selecting opens the bar; tapping opens Look up; changing view keeps the range; closing the tutor returns to the bar with the range; selecting the same range again changes nothing; clear empties it.
- [ ] **Step 2: Write the failing `use-lookup` tests** with a fake engine:
  - 古本屋 across two tokens shows the 古本屋 entry
  - one conjugated token shows the entry it shows today when tapped
  - a phrase with no entry lists its words, without particles or punctuation; choosing one opens its entry, with a way back to the list
  - 本 inside 古本 offers "Look up only 「本」", which finds 本; if it finds nothing, it says so and offers the way back
  - a selection made while the paragraph is pending gives `waiting`, then the entry once tokens arrive
  - an answer for an earlier selection is dropped
- [ ] **Step 3: Write the failing panel tests:**
  - the three tabs show which is open; **Mark as known**, **Add to deck** and `K` work for a tapped word and for a found entry
  - **Explain** is absent when the tutor is not available
  - Explain on a tapped word sends its sentence with the word; on a selection it sends the selected text and no word
  - `Esc`, the close button, a click elsewhere in the text and a chapter change clear the selection
- [ ] **Step 4: Run** `bunx vitest run src/features/books`. Expected: FAIL.
- [ ] **Step 5: Implement.** Read the selection on pointer up with a mouse, and 350 ms after the last `selectionchange` otherwise. Desktop places the panel under the selection's last line. Phones show the closed bar at the bottom of the screen without a `Sheet`, so the native handles still work; opening a view uses `Sheet`. Until the third pull request, Explain opens today's tutor rail or sheet. The panel does not take focus while it is only a bar.
- [ ] **Step 6: Run** `bun run check`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(reader): look up any selected text`.

### Task 5: Translate

**Files:**
- Create in `frontend/src/features/books/`: `model/translate-client.ts`, `model/translation-store.ts`, `hooks/use-translation.ts`, `components/translate-view.tsx`
- Create: `frontend/src/lib/wait.ts` with its test, and the badge in `frontend/public/`
- Modify: `frontend/src/features/reader/model/settings-storage.ts`, `hooks/use-reader-settings.ts`, `components/reader-settings-provider.tsx`, `frontend/src/components/ui/select.tsx`, `frontend/src/features/tutor/model/stream.ts`
- Test: one beside each new file, `settings-storage.test.ts`

**Interfaces:**
- Consumes: `POST /api/translate`, `TRANSLATE_LANGUAGES` from `@ippo/api/translate-languages`
- Produces:
  - `translateTo: string | null` in the reader settings; `null` follows `explainIn`
  - `TranslationStore = { get(text, to): Promise<string | null>; put(text, to, translation): Promise<void> }`, in the `ippo-translations` database, keyed by `[to, text]`
  - `type Translation = { kind: "loading" } | { kind: "done"; text: string } | { kind: "signed-out" } | { kind: "limit"; retryAfter: number } | { kind: "budget" } | { kind: "failed" }`
  - `waitText(seconds: number): string`, moved out of the tutor's `stream.ts`
  - optional `container` on `SelectContent`

- [ ] **Step 1: Write the failing tests:**
  - a saved translation is shown without a request; a new one is requested once and saved; a failed one is not saved
  - changing language or selection drops the late answer, but still saves it under its own text and language
  - opening the view twice while loading makes one request
  - works without saving when IndexedDB is refused
  - `translateTo` follows Explanations until chosen; an unknown stored code falls back to `null`
  - each error shows its text: "Sign in to translate." with a link, "You've used today's 200 translations. You can translate again in 6 hours.", "Translation is used up for today.", and "The translator is not answering." with **Try again**
  - the badge links to translate.google.com and the translation carries its `lang`
- [ ] **Step 2: Run** the books and reader tests. Expected: FAIL.
- [ ] **Step 3: Implement.** Language names come from `Intl.DisplayNames` in English, sorted by name. On phones, pass the dialog as the Select's `container`.
- [ ] **Step 4: Run** `bun run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(reader): translate selected text`.

### Task 6: Cards, privacy and documentation

**Files:**
- Modify: `frontend/src/features/books/model/mine-request.ts`, `hooks/use-word-entry.ts`, `frontend/src/features/landing/model/privacy-copy.ts`, `README.md`, `DESIGN.md`
- Test: `mine-request.test.ts`, `use-word-entry.test.ts`, `privacy-copy.test.ts`

- [ ] **Step 1: Write the failing tests:** a card gets the saved translation of its exact sentence in the current language; without one, `translation` is empty and nothing is requested; the privacy page names Google in both languages.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 3: Update the documents.** Privacy: the text the learner chooses to translate goes to our server and to Google; the translation is kept in the browser and, when a card uses it, in the learner's account. README: the variable, the Google setup, the 16,000-character daily cap and Google's statement. DESIGN.md: the selection bar and the new highlight. Pedro adds the variable to `api/.env.example`, which this session may not open.
- [ ] **Step 4: Commit** `feat(reader): add saved translations to cards`.

### Task 7: Check it for real and release

- [ ] **Step 1: Run the whole flow** in Chromium and Firefox, desktop and phone size, light and dark: tap, drag, cut a word, cross furigana, select before the analysis ends, move between the views, change chapter. Check that the page does not shift. Use a simulated Google and a throwaway database.
- [ ] **Step 2: Run `impeccable detect`** on the changed components. Expected: no findings.
- [ ] **Step 3: Ask Pedro** to try it on a real phone, and in Safari if he has one, since automated browsers do not show the system's own selection menu.
- [ ] **Step 4: Translate three sentences with the real key**, once Pedro agrees.
- [ ] **Step 5: Before the merge,** Pedro adds `GOOGLE_TRANSLATE_API_KEY` to the `ippo` project in Vercel and confirms the daily cap. Without the key, production shows "The translator is not answering."
- [ ] **Step 6: Open the pull request** once Pedro agrees.
