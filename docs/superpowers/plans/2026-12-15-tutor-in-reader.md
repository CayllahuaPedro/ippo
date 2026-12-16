# Tutor in the Reader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From a tapped word in the book reader, one tap opens the tutor and explains the sentence it sits in, in the learner's chosen language, with follow-ups that remember the sentence.

**Architecture:** The FastAPI tutor gains `sentence`, `explain_in` and `history` on its request and turns them into the system prompt and message history. The frontend tutor feature drops its canned answers and fixtures; `useTutorChat` becomes topic-aware (one conversation per sentence) and sends history. `BookReader` wires the word popup to the existing `TutorRail` (desktop) and a `Sheet` (phone). The standalone `/tutor` page is removed.

**Tech Stack:** FastAPI + Pydantic + Anthropic SDK (pytest), Next.js + React 19 + Vitest + Testing Library, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-15-tutor-in-reader-design.md`

## Global Constraints

- Work on a new branch from `main`: `feat/tutor-in-reader`. Commit the spec and this plan as the first commit.
- Conventional commits. **No `Co-Authored-By` or AI attribution lines** (user rule overrides the harness reminder).
- Hooks live in `.ts` files, never `.tsx`. JSX a hook would need goes in a separate component.
- Conditional Tailwind classes go through `cn(...)`, never template-literal backticks.
- No comments that restate the code.
- UI copy, identifiers and comments in English. The only Spanish strings are the `"es"` question copy and the "Español" option label.
- Explanation languages: exactly `"es" | "en"`, default `"es"`.
- Frontend checks: `cd frontend && bun run check` (typecheck, lint, lint:arch, test). Backend: `cd backend && .venv/bin/pytest`.

## Review Focus

1. Settings stored before this change (no `explainIn` key) must load as `"es"`, not crash or blank the menu → test in Task 4.
2. Tapping a word in a different sentence while an answer is still streaming must abort it; no block of the old answer may land in the new thread → test in Task 3.
3. Retrying after a failed follow-up must resend the same question and history once, without duplicating the learner turn → test in Task 3.
4. A tutor turn that failed mid-stream (some blocks not `done`) must not be sent back as history with partial text → test in Task 2.
5. On a phone, choosing "Explain this sentence" must close the dictionary sheet before the tutor sheet opens (never two sheets stacked) → test in Task 5.

---

### Task 1: Backend accepts sentence, language and history

**Files:**
- Modify: `backend/app/models/tutor.py` (`TutorAsk`)
- Modify: `backend/app/services/tutor.py` (`build_system_prompt`, `stream_tutor_events`)
- Test: `backend/tests/test_tutor_service.py`, `backend/tests/test_tutor_api.py`

**Interfaces:**
- Produces (wire format, JSON body of `POST /tutor`):
  `{ question, level, known_words, focus_word?, sentence?: str|null (max 1000), explain_in: "es"|"en" (default "es"), history: [{ role: "learner"|"tutor", text: str (1..8000) }] (max 20 items, default []) }`
- `TutorMessage(BaseModel)`: `role: Literal["learner","tutor"]`, `text: str`.

- [ ] **Step 1: Create the branch and commit the docs**

```bash
git switch main && git pull && git switch -c feat/tutor-in-reader
git add docs/superpowers/specs/2026-12-15-tutor-in-reader-design.md docs/superpowers/plans/2026-12-15-tutor-in-reader.md
git commit -m "docs: design and plan the tutor in the reader"
```

- [ ] **Step 2: Write failing tests** in `test_tutor_service.py`:
  - `test_prompt_quotes_the_sentence`: `build_system_prompt(TutorAsk(question="q", sentence="今しかない。", focus_word="しか"))` contains `「今しかない。」` and `「しか」`.
  - `test_prompt_names_the_explanation_language`: with `explain_in="es"` the prompt contains `"Spanish"`; with `"en"` it contains `"English"` and not `"Spanish"`.
  - `test_default_language_is_spanish`: `TutorAsk(question="q").explain_in == "es"`.
  - `test_history_becomes_alternating_messages`: ask with `history=[{"role":"learner","text":"a"},{"role":"tutor","text":"b"}]`, question `"c"` → captured `messages == [{"role":"user","content":"a"},{"role":"assistant","content":"b"},{"role":"user","content":"c"}]`.
  And in `test_tutor_api.py`: `test_rejects_an_unknown_language` → `explain_in="fr"` returns 422; `test_rejects_too_long_a_history` → 21 items returns 422.

- [ ] **Step 3: Run them to see them fail**

Run: `cd backend && .venv/bin/pytest tests/test_tutor_service.py tests/test_tutor_api.py -v`
Expected: the new tests FAIL (unknown fields / missing text).

- [ ] **Step 4: Implement.** Add the fields to `TutorAsk` with the limits above. In `build_system_prompt`: when `sentence` is set, a part telling the model the learner is reading 「sentence」, to explain what it means and how its grammar works, centred on 「focus_word」 when present (replaces the current focus-word-only part when a sentence exists); always a part: "Write every prose block and every example gloss in {Spanish|English}. Japanese stays Japanese." Update `_FORMAT_RULES` wording only if it hard-codes "English gloss". In `stream_tutor_events`, build `messages` from `history` (learner→`user`, tutor→`assistant`) followed by the question as `user`.

- [ ] **Step 5: Run the backend suite**

Run: `cd backend && .venv/bin/pytest`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/app/models/tutor.py backend/app/services/tutor.py backend/tests
git commit -m "feat(backend): tutor explains a sentence in the learner's language with history"
```

---

### Task 2: Frontend stream sends the new request and drops canned answers

**Files:**
- Modify: `frontend/src/features/tutor/types.ts` (`TutorAsk`)
- Create: `frontend/src/features/tutor/model/ask-body.ts`, test `ask-body.test.ts`
- Modify: `frontend/src/features/tutor/model/stream.ts`

**Interfaces:**
- Consumes: wire format from Task 1.
- Produces:
  - `type ExplainLanguage = "es" | "en"` (exported from `types.ts` and from the feature `index.ts`).
  - `TutorAsk = { question: string; focusWord?: string; sentence?: string; level: string; knownWords: number; explainIn: ExplainLanguage; history: TutorTurn[] }`.
  - `askBody(ask: TutorAsk): Record<string, unknown>` — the JSON body.
  - `tutorAvailable: boolean` (replaces `tutorSource`), `streamTutor(ask, signal)` unchanged signature, backend only.

- [ ] **Step 1: Write failing tests** in `ask-body.test.ts`:
  - maps `focusWord`/`knownWords`/`explainIn` to `focus_word`/`known_words`/`explain_in`, `sentence` absent → `null`.
  - history: a learner turn → `{role:"learner", text}`; a tutor turn whose blocks are all `done` → `{role:"tutor", text}` where `text` is one JSON line per block (`{"kind":"prose","text":…}` / `{"kind":"example","japanese":…,"gloss":…}`) joined with `\n`.
  - a tutor turn with any block not `done` is left out of history entirely (Review Focus 4).
- [ ] **Step 2: Run** `cd frontend && bun run test src/features/tutor/model/ask-body.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** `askBody` and the type changes. In `stream.ts`: delete `canned`, `streamCanned`, the mock timing constants and tokeniser; `streamTutor` calls `streamFromBackend` with `body: JSON.stringify(askBody(ask))`; export `tutorAvailable = Boolean(API)`.
- [ ] **Step 4: Run** `bun run check` → PASS. Fix callers only as far as compiling needs: `use-tutor-chat.ts` and its test for the `TutorAsk` shape, `tutor-panel.tsx` drops the mock note (`tutorSource` is gone). Behaviour changes come in Task 3; the `/tutor` page is deleted in Task 6.
- [ ] **Step 5: Commit** `feat(frontend): send sentence, language and history to the tutor`.

---

### Task 3: `useTutorChat` holds one conversation per sentence

**Files:**
- Modify: `frontend/src/features/tutor/hooks/use-tutor-chat.ts`, test `use-tutor-chat.test.ts`

**Interfaces:**
- Consumes: `TutorAsk`, `ExplainLanguage`, `streamTutor` (Task 2).
- Produces:
  - `type TutorTopic = { sentence: string; focusWord?: string }`
  - `useTutorChat(learner: { level: string; knownWords: number; explainIn: ExplainLanguage }): TutorChat`
  - `TutorChat = { turns; thinking; waiting; error; topic: TutorTopic | null; explain(topic: TutorTopic): void; send(question: string): void; retry(): void; clear(): void }`
  - `explainQuestion: Record<ExplainLanguage, string>` = `{ es: "¿Qué significa esta oración y cómo funciona su gramática?", en: "What does this sentence mean, and how does its grammar work?" }`

- [ ] **Step 1: Write failing tests** (keep the existing ones that still apply, adapted to the new signature):
  - `explain` clears earlier turns, sets `topic`, adds a learner turn with `explainQuestion[explainIn]`, and calls `streamTutor` with `sentence`, `focusWord`, `explainIn` and `history: []`.
  - a follow-up `send("why しか?")` calls `streamTutor` with the same `sentence` and `history` equal to the two earlier turns.
  - `explain` with a new topic while the previous answer streams: the earlier stream's signal is aborted and no event from it appears in `turns` (Review Focus 2).
  - after a failed follow-up, `retry()` calls `streamTutor` again with the same question and history and `turns` gains no extra learner turn (Review Focus 3).
- [ ] **Step 2: Run** `bun run test src/features/tutor/hooks` → new tests FAIL.
- [ ] **Step 3: Implement.** History is the turns *before* the question being asked, captured when it is sent (so retry reuses it). Drop the `seed` and `focusWord` parameters.
- [ ] **Step 4: Run** `bun run check` → PASS. Update `app/(app)/tutor/page.tsx` to the new signature (`explainIn: "es"`) just so it compiles; Task 6 deletes it.
- [ ] **Step 5: Commit** `feat(frontend): keep one tutor conversation per sentence`.

---

### Task 4: "Explanations" reader setting

**Files:**
- Modify: `frontend/src/features/reader/model/settings-storage.ts`, test `settings-storage.test.ts`
- Modify: `frontend/src/features/reader/hooks/use-reader-settings.ts`, `components/reader-settings-provider.tsx`
- Modify: `frontend/src/features/books/components/display-menu.tsx`, test `display-menu.test.tsx`

**Interfaces:**
- Produces: `ReaderSettingsValues.explainIn: "es" | "en"` (default `"es"`); `ReaderSettings.setExplainIn(value)`; `DisplayMenu` props `explainIn`, `onExplainIn`.
- The reader feature must not import from the tutor feature (check `lint:arch`): declare the `"es" | "en"` union in `features/reader/types.ts` as `ExplainLanguage` too, or in `@/lib/types` and import it from both features — pick whichever `lint:arch` allows.

- [ ] **Step 1: Write failing tests:**
  - `parseSettings('{"furigana":"off"}').explainIn === "es"` (Review Focus 1) and `parseSettings('{"explainIn":"fr"}').explainIn === "es"`; `"en"` round-trips.
  - `display-menu.test.tsx`: opening the menu shows a field labelled "Explanations" with options "Español" and "English"; choosing "English" calls `onExplainIn("en")`.
- [ ] **Step 2: Run** `bun run test src/features/reader src/features/books/components/display-menu.test.tsx` → FAIL.
- [ ] **Step 3: Implement** — a `Field label="Explanations" hint="Tutor language"` with a `Segmented` after Furigana; `BookReader` passes the new props.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(frontend): choose the tutor's explanation language in the reader`.

---

### Task 5: Wire the tutor into the book reader

**Files:**
- Modify: `frontend/src/features/books/model/sentence.ts` (+ test) — add `sentenceOfPick`
- Modify: `frontend/src/features/books/hooks/use-word-entry.ts` — use `sentenceOfPick` for mining
- Create: `frontend/src/features/books/components/explain-button.tsx`
- Modify: `frontend/src/features/tutor/components/tutor-panel.tsx`, `tutor-rail.tsx`
- Modify: `frontend/src/features/books/components/book-reader.tsx`
- Test: `frontend/src/features/books/components/explain-button.test.tsx`, `frontend/src/features/books/components/book-reader-tutor.test.tsx`

**Interfaces:**
- Consumes: `useTutorChat`, `TutorChat`, `TutorTopic`, `tutorAvailable` (Tasks 2–3), `explainIn` setting (Task 4).
- Produces:
  - `sentenceOfPick(pick: TokenPick, paragraphs: string[]): string` — the exact computation `useWordEntry.mine` does today (paragraph from `paragraphIndexOf(pick.key)`, `sentenceAt` with the token start or `indexOf(surface)` fallback).
  - `ExplainButton({ onExplain }: { onExplain: () => void })` — label "Explain this sentence", chat icon, same outline style as the popup's old tutor button.
  - `TutorPanel({ chat, className })` — header shows `chat.topic.sentence` (lang="ja") when present; no suggestions, no mock note; empty hint: "Tap a word and choose “Explain this sentence”."
  - `TutorRail({ chat, onClose })` — adds a close button (aria-label "Close tutor").

- [ ] **Step 1: Write failing tests:**
  - `sentence.test.ts`: `sentenceOfPick` returns the sentence containing the token for a pick with `start`, and falls back to `indexOf` when `start` is absent.
  - `book-reader-tutor.test.tsx` (render `BookReader` with the hooks it already mocks in nearby tests, or extract the open/close logic into a `useTutorDock` hook in a `.ts` file and test that instead): clicking "Explain this sentence" calls `chat.explain` with `{ sentence, focusWord: entry.lemma }`, clears the word pick, and opens the tutor; on a phone viewport the dictionary sheet is closed when the tutor sheet is open (Review Focus 5).
  - With `tutorAvailable` false, the popup shows no "Explain this sentence" button.
- [ ] **Step 2: Run** the new tests → FAIL.
- [ ] **Step 3: Implement.** In `BookReader`: `const chat = useTutorChat({ level: learner.level, knownWords: learner.knownWords, explainIn })` (`learner` from `@/lib/fixtures`); `tutorOpen` state; `ExplainButton` added to the popup `actions` only when `tutorAvailable`. Desktop: wrap the reader pane and `{tutorOpen ? <TutorRail …/> : null}` in a flex row, rail ~380px wide. Phone: a second `Sheet` (label "Tutor") holding `TutorPanel`, opened only after `setPick(null)`.
- [ ] **Step 4: Run** `bun run check` → PASS.
- [ ] **Step 5: Manual check** with the backend running (`backend/.env` key set, `frontend/.env.local` has `NEXT_PUBLIC_TUTOR_API=http://localhost:8000`): open a book, tap a word, "Explain this sentence" → Spanish explanation streams in the rail; ask a follow-up; switch to English in Aa and explain again → English. Narrow the window to phone width and repeat.
- [ ] **Step 6: Commit** `feat(frontend): explain the sentence under a tapped word from the reader`.

---

### Task 6: Remove the standalone tutor page and fixtures

**Files:**
- Delete: `frontend/src/app/(app)/tutor/page.tsx`, `frontend/src/features/tutor/fixtures.ts`
- Modify: `frontend/src/components/app-shell.tsx` (drop the Tutor nav entry)
- Modify: `frontend/src/features/tutor/index.ts` (drop `tutorSuggestions`, `tutorThread`, `tutorSource`; export `tutorAvailable`, `TutorTopic`, `ExplainLanguage`)
- Modify: `frontend/src/features/landing/fixtures.ts` — it uses `tutorThread[1]`; move that one turn's literal into the landing fixtures.
- Modify: `frontend/src/features/tutor/components/tutor-composer.tsx` — remove the `suggestions` prop if nothing passes it any more.

- [ ] **Step 1:** `grep -rn "tutorThread\|tutorSuggestions\|tutorSource\|/tutor\"" frontend/src` → only the files above.
- [ ] **Step 2:** Make the changes.
- [ ] **Step 3: Run** `cd frontend && bun run check` → PASS; the grep from Step 1 returns nothing.
- [ ] **Step 4: Commit** `refactor(frontend): remove the standalone tutor page and its fixtures`.
