# Review Anki Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring Ippo's review close to Anki. The user can undo, edit, flag and delete cards, browse them, hear the word, and see statistics.

**Architecture:** The Hono API on Drizzle/Postgres gains one migration (`card.flag` and `review_log.previous_schedule`), two card routes, an undo route, card filters and a stats route. The Next.js `features/review` module gains client methods, session undo, a shared card editor, a browser page, a speech port and a stats page with hand-written SVG charts.

**Tech Stack:** Bun, Hono, Drizzle ORM (Postgres, PGlite in tests), ts-fsrs, zod, Next.js App Router, React, Tailwind, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-review-anki-parity-design.md`

## Global Constraints

- One PR per ticket, in this order: PED-40 (tasks 1–4), PED-41 (tasks 5–6), PED-43 (task 7), PED-42 (tasks 8–9).
- Hooks live in `.ts` files and never in `.tsx`. Any JSX a hook needs goes into a component.
- No redundant comments. In Tailwind, conditional classes go through `cn(...)`, never through template literals.
- All copy and identifiers are in English. Follow `DESIGN.md` (light and dark).
- Conventional commits, with no AI attribution lines.
- Flags: `0` means none. `1` to `7` are red, orange, green, blue, pink, turquoise and purple.
- Edit limits match mining: `reading` ≤ 100, `gloss` ≤ 2000, `sentence` ≤ 1000, all trimmed.
- The client never sends a schedule. Undo restores the snapshot the server saved.
- Never trigger `window.confirm`/`alert`. Confirmations happen inside the page.
- API checks: `cd api && bun test && bun run typecheck`. Frontend checks: `cd frontend && bun run check`.

## Review Focus

1. **Undo after the card was reviewed again in another tab.** Undo of the stale log returns `409` and leaves the schedule unchanged (Task 1 test).
2. **Re-mining a deleted word.** It revives the card with a fresh schedule instead of returning the dead row (Task 2 test).
3. **A deleted card mid-session.** It leaves the queue and every deck count, and its logs still count in the stats (Task 2 and Task 8 tests).
4. **A browser with no Japanese voice, or no `speechSynthesis` at all.** Nothing throws and the speaker button is hidden (Task 7 test).
5. **Shortcuts while the editor is open.** Typing `1`–`4`, `E`, `R` or Space in an input must not rate, reveal or speak (Task 4 test).

---

## PED-40 · Undo, edit, flag and delete

### Task 1: Snapshot reviews and undo them (API)

**Files:**
- Modify: `api/src/db/schema.ts` (`card`: add `flag`; `reviewLog`: add `previousSchedule`)
- Create: `api/drizzle/0007_review_undo_flags.sql` (via `bun run db:generate`, then rename)
- Modify: `api/src/routes/reviews.ts`
- Test: `api/tests/reviews.test.ts`

**Interfaces:**
- Produces:
  - `card.flag`: `smallint("flag").notNull().default(0)`, with the check `card_flag_range` set to `flag between 0 and 7`.
  - `reviewLog.previousSchedule`: `jsonb("previous_schedule").$type<StoredSchedule>()`, nullable.
  - `POST /api/reviews` now returns `{ reviewId: string, schedule }` with status 201.
  - `POST /api/reviews/:id/undo` returns `200 { schedule: { due, state } }`, `404` (no such log for this user) or `409 { error: "not undoable" }`.

- [ ] **Step 1: Write the failing tests** in `reviews.test.ts`, under `describe("POST /api/reviews/:id/undo")`:
  - `"restores the schedule from before the review"`: rate 3, then undo `reviewId`. Expect 200, the stored `card_schedule` to deep-equal the row read before the review, and no `review_log` rows for the card.
  - `"rejects undoing a review that is not the card's latest"`: rate 3, advance the clock, rate 3 again, then undo the first `reviewId`. Expect 409 and the schedule unchanged.
  - `"rejects undoing a log without a snapshot"`: insert a `review_log` directly with `previousSchedule: null`. Expect 409.
  - `"hides another user's review"`: Bob undoes Alice's `reviewId`. Expect 404.
  - Extend `"logs the review…"`: assert that the response has a `reviewId` and that `logs[0].previousSchedule.reps === 0`.
- [ ] **Step 2:** Run `cd api && bun test tests/reviews.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Migration.** Add both columns to `schema.ts`. Run `bun run db:generate`, rename the output to `0007_review_undo_flags.sql`, and keep `meta/_journal.json` consistent.
- [ ] **Step 4: Implement.**
  - Store dates in `previousSchedule` as ISO strings. Add `toStoredSchedule(row: ScheduleRow): StoredSchedule` and `fromStoredSchedule(s: StoredSchedule): ScheduleRow` in `api/src/srs.ts`.
  - `POST /` inserts `previousSchedule: toStoredSchedule(current.schedule)` and returns the log id.
  - The undo transaction:
    1. Select the log joined to a live card of this user, `for update`.
    2. Check that it is the card's latest log (`max(reviewedAt)` for that `cardId`) and that its snapshot is non-null.
    3. Update `card_schedule` from the snapshot and delete the log.
- [ ] **Step 5:** Run `bun test && bun run typecheck`. Expected: PASS.
- [ ] **Step 6: Commit** with `feat(api): snapshot schedules so a review can be undone`.

### Task 2: Edit, flag, delete and revive cards (API)

**Files:**
- Modify: `api/src/routes/cards.ts`
- Test: `api/tests/cards.test.ts`, `api/tests/decks.test.ts`

**Interfaces:**
- Consumes: `card.flag` (Task 1).
- Produces:
  - `PATCH /api/cards/:id` with body `{ reading?, gloss?, sentence?, flag? }` (at least one key). Returns `200 { card: CardView }` or `404`.
  - `DELETE /api/cards/:id` returns `204` or `404`.
  - `toCardView` adds `flag: number`.
  - `POST /api/cards` on a soft-deleted `(user, item)` revives the card with status `201`.

- [ ] **Step 1: Write the failing tests:**
  - `"edits reading, meaning and sentence"`: a PATCH returns the updated values and `updatedAt` moves forward.
  - `"sets and clears a flag"`: `flag: 4`, then `flag: 0`. Expect `flag: 8` to return 400.
  - `"rejects an empty patch"`: `{}` returns 400.
  - `"does not touch another user's card"`: PATCH and DELETE from Bob return 404.
  - `"deletes a card out of due and deck counts"`: after DELETE returns 204, `/cards/due` and `/decks` no longer include it.
  - `"revives a deleted card when the word is mined again"`: DELETE, mine `minedWord({ gloss: "kitty" })`. Expect 201, the same `itemId`, `gloss: "kitty"`, `deletedAt` null and the card due now with state `new`.
- [ ] **Step 2:** Run `bun test tests/cards.test.ts tests/decks.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The patch schema is `mineSchema.pick({ reading, gloss, sentence }).partial().extend({ flag: z.int().min(0).max(7).optional() }).refine(nonEmpty)`. Both routes scope on `ownedBy(userId)`. DELETE sets `deletedAt = now()`.
  - Revival in `POST /`: when the insert conflicts and the existing row has `deletedAt`, update its fields, clear `deletedAt` and `flag`, replace its `card_schedule` with `newSchedule(id, at)` inside the transaction, and return 201.
- [ ] **Step 4:** Run `bun test && bun run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(api): edit, flag, delete and revive cards`.

### Task 3: Client methods and session undo (frontend)

**Files:**
- Modify: `frontend/src/features/review/types.ts`, `model/review-client.ts`, `hooks/use-review-session.ts`
- Create: `frontend/src/features/review/model/flags.ts`
- Test: `model/review-client.test.ts`, `hooks/use-review-session.test.ts`, `model/flags.test.ts`

**Interfaces:**
- Consumes: the routes from Tasks 1 and 2.
- Produces:
  - `type Flag = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7`. `ReviewCard` gains `flag: Flag`.
  - `type CardEdit = Partial<{ reading: string; gloss: string; sentence: string; flag: Flag }>`.
  - `ReviewClient` gains:
    - `review(...)` now returns `Promise<{ reviewId: string }>`
    - `undo(reviewId: string): Promise<"ok" | "not-undoable">`
    - `edit(cardId: string, edit: CardEdit): Promise<void>`
    - `remove(cardId: string): Promise<void>`
  - `FLAGS: readonly { flag: Flag; name: string; color: string }[]` in `flags.ts`, with names Red…Purple and CSS variables `--flag-1` to `--flag-7`.
  - `useReviewSession` adds `canUndo: boolean`, `undo(): Promise<void>`, `edit(edit: CardEdit): Promise<void>` (patches `current` in place) and `remove(): Promise<void>` (drops `current` and does not count it as reviewed).

- [ ] **Step 1: Write the failing tests** (fake client, as in the current hook tests):
  - `"undo puts the last rated card back at the front, unrevealed"`: rate A, then undo. Expect `current.id === A`, `revealed === false`, `reviewed === 0` and `client.undo` called with A's `reviewId`.
  - `"undo walks back through several ratings"`: rate A then B, undo twice. Expect A to be current and `canUndo` false.
  - `"a not-undoable answer drops the stack and keeps the card"`: expect `canUndo` false and `current` unchanged.
  - `"edit updates the current card"` and `"remove skips the card without counting it"`.
  - Client tests: each method hits the right route and method. `undo` maps 409 to `"not-undoable"`.
- [ ] **Step 2:** Run `cd frontend && bun run test -- review`. Expected: FAIL.
- [ ] **Step 3: Implement.** The undo stack is `useState<{ reviewId: string; card: ReviewCard }[]>`. Push on a successful rate and clear it on reload.
- [ ] **Step 4:** Run `bun run check`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(review): undo, edit and delete in the review session`.

### Task 4: Card editor, card menu and shortcuts (frontend)

**Files:**
- Create: `components/card-editor.tsx`, `components/card-menu.tsx`, `components/flag-marker.tsx`, `components/confirm-delete.tsx`
- Modify: `hooks/use-review-keys.ts`, `components/review-session.tsx`, `components/review-card.tsx`, `frontend/src/app/globals.css` (`--flag-1..7`, light and dark)
- Test: `hooks/use-review-keys.test.ts`, `components/review-session.test.tsx`, `components/card-editor.test.tsx`

**Interfaces:**
- Consumes: `useReviewSession` additions and `FLAGS` (Task 3).
- Produces:
  - `CardEditor({ card, onSave(edit: CardEdit), onCancel })`, a `<form>` with reading, meaning and sentence fields. Reused by Task 6.
  - `FlagMarker({ flag })`.
  - `useReviewKeys` options gain `undo`, `edit`, `flag(f: Flag)` and `remove`.

- [ ] **Step 1: Write the failing tests:**
  - Keys:
    - `Ctrl+Z` calls `undo`, and so does `Meta+Z`.
    - `E` calls `edit`.
    - `Ctrl+3` calls `flag(3)`. Pressing it again on a card flagged 3 calls `flag(0)`, so the toggle lives in the session component, and its test covers it.
    - `Ctrl+Delete` calls `remove`.
    - Any key inside an `input` or `textarea` calls nothing.
  - Session: the editor opens with `E`, and saving calls `client.edit`. Delete shows an in-page confirmation, and confirming calls `client.remove`. The flag marker shows the flag's name to screen readers.
- [ ] **Step 2:** Run `bun run test -- review`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Replace the blanket `ctrlKey` early return with explicit modifier handling.
  - Render the editor as a native `<dialog>` opened with `showModal()`.
  - Put the card menu (Edit, Flag ▸, Delete) next to the timer.
- [ ] **Step 4:** Run `bun run check`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(review): card editor, flags and delete while reviewing`. Open PR "PED-40".

## PED-41 · Card browser

### Task 5: Search and filter cards (API)

**Files:**
- Modify: `api/src/routes/cards.ts` (`GET /`)
- Test: `api/tests/cards.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/cards?q&deck&flag&limit=100&offset=0` returns `{ cards: (CardView & { deckId, due, state })[], total }`, sorted by `createdAt` descending.
  - The existing `itemId` param keeps working, for the extension.

- [ ] **Step 1: Write the failing tests:**
  - `q: "ねこ"` matches by reading and `q: "CAT"` matches the meaning case-insensitively.
  - `deck` filters to a single deck's cards.
  - `flag: 2` returns only orange-flagged cards.
  - `limit`/`offset` page through the results, and `total` counts all matches.
  - Deleted cards never appear.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `q` uses `ilike` over the four columns with `%` and `_` escaped.
  - `deck` is filtered in the API process with `deckIdOfCard`, as `dueCards` already does.
  - Join `card_schedule` to get `due` and `state`.
- [ ] **Step 4:** Run `bun test && bun run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(api): search and filter cards for the browser`.

### Task 6: Browser page (frontend)

**Files:**
- Create:
  - `frontend/src/app/(app)/review/browse/page.tsx`
  - `features/review/model/card-client.ts`
  - `hooks/use-card-browser.ts`
  - `components/card-browser.tsx`
  - `components/card-row.tsx`
- Modify: `components/deck-list.tsx` (a "Browse" link in the header), `features/review/index.ts`
- Test: `hooks/use-card-browser.test.ts`, `components/card-browser.test.tsx`, `app/(app)/review/browse/page.test.tsx`

**Interfaces:**
- Consumes: `CardEditor`, `FlagMarker`, `FLAGS` (Task 4), and `edit`/`remove` from `ReviewClient` (Task 3).
- Produces: `useCardBrowser(client?)`, which returns `{ status, cards, total, query, setQuery, deck, setDeck, flag, setFlag, selected, select, save, remove, more }`.

- [ ] **Step 1: Write the failing tests:**
  - Typing a query refetches after a 250 ms debounce. Use fake timers and expect one call.
  - Picking a deck or a flag refetches from offset 0.
  - Selecting a row opens the editor. Saving updates the row in place. Deleting removes it and lowers `total`.
  - The signed-out state shows the sign-in message.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Desktop (`lg`) is a table with columns word, meaning, deck, due and flag, with the editor as a side panel.
  - Mobile is a list, with the editor as a bottom sheet in a `<dialog>`.
  - The deck options come from `DeckClient.decks()`.
  - "Load more" calls `more()`.
- [ ] **Step 4:** Run `bun run check`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(review): card browser with search and filters`. Open PR "PED-41".

## PED-43 · Word audio

### Task 7: Speak the word (frontend)

**Files:**
- Create: `features/review/model/speech.ts`, `hooks/use-word-audio.ts`, `components/speak-button.tsx`
- Modify: `components/review-card.tsx`, `components/review-session.tsx`, `hooks/use-review-keys.ts` (`R`)
- Test: `model/speech.test.ts`, `hooks/use-word-audio.test.ts`, `hooks/use-review-keys.test.ts`

**Interfaces:**
- Produces:
  - `type Speaker = { available(): boolean; speak(text: string): void }`.
  - `createBrowserSpeaker(synth = globalThis.speechSynthesis): Speaker` picks the first voice whose `lang` starts with `ja`, re-checking on `voiceschanged`. It cancels any previous utterance before speaking.
  - `useWordAudio(word: string, revealed: boolean, speaker?: Speaker)` returns `{ available, play }` and calls `play` once when `revealed` turns true.

- [ ] **Step 1: Write the failing tests:**
  - `available()` is false when `synth` is undefined or has no `ja` voice.
  - `speak` sets `lang = "ja-JP"` and the voice.
  - The hook plays once on reveal and not again on re-render.
  - `R` calls `play` only while revealed.
  - The speaker button is absent when audio is unavailable.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Add `IconAudio`, which already exists, to the button, labelled "Play word".
- [ ] **Step 4:** Run `bun run check`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(review): speak the word on reveal`. Open PR "PED-43".

## PED-42 · Statistics

### Task 8: Stats endpoint (API)

**Files:**
- Create: `api/src/stats.ts` (pure aggregation), `api/src/routes/stats.ts`
- Modify: `api/src/app.ts` (`.route("/stats", statsRoutes({ auth, db, now }))`)
- Test: `api/tests/stats.unit.test.ts`, `api/tests/stats.test.ts`

**Interfaces:**
- Consumes: `previousSchedule` (Task 1), `studyDayStart` and `timeZoneOr` from `study-day.ts`, and `deckIdOfCard`.
- Produces:
  - `GET /api/stats?tz&deck` returns:
    ```ts
    {
      heatmap: { day: string /* YYYY-MM-DD */; count: number }[];   // 365 days ending today, zeros included
      forecast: { day: string; count: number }[];                     // 30 days starting today; overdue counted today
      retention: Record<"week" | "month" | "year", { young: Rate; mature: Rate; all: Rate }>;
    }
    type Rate = { passed: number; total: number };
    ```
  - Pure functions in `stats.ts`: `heatmapOf(logs, today, tz)`, `forecastOf(schedules, today, tz)` and `retentionOf(logs, at)`.

- [ ] **Step 1: Write the failing unit tests:**
  - A review at 03:00 local time counts toward the previous study day (the 4 a.m. boundary).
  - The heatmap has exactly 365 entries and the forecast exactly 30.
  - An overdue card counts toward today in the forecast.
  - Retention:
    - counts only logs whose previous state was review (state 2)
    - treats ratings 2–4 as passes
    - splits young and mature at `scheduledDays < 21` of the previous schedule
    - for logs without a snapshot, falls back to `elapsedDays >= 1`
- [ ] **Step 2: Write the failing route tests:**
  - 401 without a session.
  - `deck` scopes every series.
  - A deleted card's past reviews still appear in the heatmap and retention, but not in the forecast.
- [ ] **Step 3:** Run `bun test tests/stats*`. Expected: FAIL.
- [ ] **Step 4:** Implement. Load this user's logs for the last 365 days and the live schedules, then aggregate in `stats.ts`.
- [ ] **Step 5:** Run `bun test && bun run typecheck`. Expected: PASS.
- [ ] **Step 6: Commit** with `feat(api): review statistics`.

### Task 9: Stats page (frontend)

**Files:**
- Create:
  - `frontend/src/app/(app)/review/stats/page.tsx`
  - `features/review/model/stats-client.ts`
  - `hooks/use-review-stats.ts`
  - `components/stats-view.tsx`
  - `components/review-heatmap.tsx`
  - `components/due-forecast.tsx`
  - `components/retention-table.tsx`
- Modify: `components/deck-list.tsx` (the "Stats" link)
- Test: `hooks/use-review-stats.test.ts`, `components/stats-view.test.tsx`

**Interfaces:**
- Consumes: the `GET /api/stats` shape from Task 8.

- [ ] **Step 1:** Invoke the `dataviz` skill. Validate a sequential heatmap ramp and the forecast bar color against the `DESIGN.md` surfaces in light and dark, and record the hex values as CSS variables in `globals.css`.
- [ ] **Step 2: Write the failing tests:**
  - The heatmap renders 365 cells, and each cell has an accessible label like `"12 reviews on 2026-12-18"`.
  - The forecast has 30 bars.
  - Retention shows `—` when `total === 0`, otherwise a percentage with one decimal.
  - The deck filter refetches.
- [ ] **Step 3:** Run the tests. Expected: FAIL.
- [ ] **Step 4:** Implement the charts as hand-written SVG. The heatmap is 53 week columns by 7 rows and scrolls horizontally on mobile.
- [ ] **Step 5:** Run `bun run check`. Expected: PASS.
- [ ] **Step 6: Commit** with `feat(review): statistics page`. Open PR "PED-42".
