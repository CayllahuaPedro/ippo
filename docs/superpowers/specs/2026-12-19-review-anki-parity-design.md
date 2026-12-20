# Review: Anki parity (PED-40, PED-41, PED-42, PED-43)

Date: 2026-12-19. Linear: PED-40, PED-41, PED-42, PED-43. Deferred: PED-62 (Migaku-style card format).

## Intent

Ippo's review should feel as close to Anki as possible. Today the session can only reveal a card and rate it. These four tickets add what an Anki user reaches for every day:

- undo, edit, flag and delete a card
- a card browser
- word audio
- statistics

## Goals

- **PED-40.** While reviewing, the user can:
  - undo the last rating with `Ctrl+Z`
  - edit the card's reading, meaning and sentence
  - toggle one of Anki's seven colored flags with `Ctrl+1` to `Ctrl+7`
  - delete the card
- **PED-41.** A browser at `/review/browse`. It lists every card and searches its text. It filters by deck and by flag. Clicking a card opens the same editor, which can also flag or delete it.
- **PED-43.** The word is spoken when the answer is revealed, and `R` replays it, as in Anki.
- **PED-42.** A statistics screen at `/review/stats` with:
  - a heatmap of reviews per day
  - a forecast of the cards due in the next 30 days
  - true retention

## Non-goals

- The Migaku card format (PED-62): furigana, pitch accent, sentence translation, screenshot, sentence audio and notes. The card keeps its current fields.
- Suspend and bury, as PED-40 states.
- Undoing anything other than a rating, such as an edit, a flag or a delete.
- Recorded audio. The design leaves room for it later.
- Editing the word itself. The word is the card's identity (`itemId`).

## Anti-goals

- The client must never dictate a schedule. Undo restores a state the server saved.
- No feature may break the daily new-card limit or the deck counts. A deleted card disappears from every count.

## Approaches to undo

| | How it works | Trade-off |
|---|---|---|
| **A. Schedule snapshot (chosen)** | Before applying FSRS, the server stores the previous `card_schedule` in the review's log row. Undo restores that snapshot and deletes the log row. | Exact, simple to test, and the server stays the source of truth. Costs one migration and a few bytes per review. |
| B. ts-fsrs `rollback()` | Rebuilds the previous state from the log. | `review_log` lacks the fields it needs (stability, difficulty, state, steps), so it needs a migration anyway. Exactness depends on the library. |
| C. Client-side undo | The client keeps the previous state and sends it back. | Rejected, because the client would dictate the schedule. |

Pedro chose A.

## Design

### Data (one migration)

- `review_log.previous_schedule jsonb null`: the `card_schedule` row as it was before the review. Rows from before this change stay `null` and cannot be undone.
- `card.flag smallint not null default 0`, with a check `between 0 and 7`. `0` means no flag. `1` to `7` follow Anki's order: red, orange, green, blue, pink, turquoise, purple.
- Deleting a card sets the existing `card.deleted_at`, a soft delete. Its review history stays in the statistics.

### API

| Route | Purpose |
|---|---|
| `POST /reviews` | Returns the new log's `reviewId` next to the schedule, and stores `previous_schedule` in the same transaction. |
| `POST /reviews/:id/undo` | Restores `previous_schedule` and deletes the log row in one transaction. Returns `409` if the log is not the card's latest one or has no snapshot. Returns `404` if the log belongs to another user. |
| `PATCH /cards/:id` | Partial update of `reading`, `gloss`, `sentence` and `flag`, with the same length limits as mining. Bumps `updatedAt`. |
| `DELETE /cards/:id` | Soft delete. Returns `204`. |
| `GET /cards` | Gains `q` (case-insensitive search over word, reading, meaning and sentence), `deck`, `flag`, `limit` (default 100) and `offset`. Each card also returns `flag`, `deckId`, `due` and `state`. |
| `GET /stats?tz&deck` | Returns `heatmap` (one count per study day for the last 365 days), `forecast` (cards due per day for the next 30 days, overdue counted today) and `retention`. |

`retention` holds the true retention of the last 7, 30 and 365 days, split into young (interval under 21 days) and mature cards. As in Anki, it counts only reviews of cards that were in the review state. A pass is any rating above Again. The state at review time comes from `previous_schedule`. Older logs without a snapshot count when `elapsed_days >= 1`.

The study day and its 4 a.m. boundary reuse `study-day.ts`, so the heatmap and forecast days match the daily limit.

### Frontend

- **Session (PED-40).**
  - The undo stack holds the `reviewId`s rated in this session. `Ctrl+Z` undoes the newest one, puts its card back at the front of the queue unrevealed, and lowers the reviewed count.
  - A card menu next to the timer offers Edit, Flag and Delete. Shortcuts follow Anki: `E` edit, `Ctrl+1` to `Ctrl+7` flag, `Ctrl+Delete` delete.
  - Delete asks for confirmation inside the page, never with a browser dialog.
  - The current flag shows as a colored marker on the card.
- **Editor.** One `card-editor` component, used by the session (as a dialog) and by the browser (as a side panel on desktop and a sheet on mobile).
- **Browser (PED-41).** `/review/browse`, linked from the deck list.
  - Desktop: a table with columns for word, meaning, deck, due and flag.
  - Mobile: a list.
  - A search box (debounced) and deck and flag filters.
- **Audio (PED-43).** The Web Speech API with a `ja-JP` voice speaks the word on reveal. `R` and a speaker button replay it. With no Japanese voice, the button is hidden and nothing plays. Playback sits behind a small `speak(word)` port so recorded audio can replace it later.
- **Statistics (PED-42).** `/review/stats`, linked from the deck list, with an optional deck filter. The charts are hand-written SVG with no chart library, following the `dataviz` skill. The palette is validated against the `DESIGN.md` surfaces in light and dark.

### Order of delivery

One PR per ticket, in this order: PED-40, PED-41, PED-43, PED-42. Each later ticket reuses what the earlier ones built.

## Builder's calls

- Re-mining a deleted card revives it: it clears `deleted_at`, updates the fields from the new mining, and starts a fresh schedule. Otherwise the unique `(user, item)` key would make the word impossible to mine again.
- Audio always plays on reveal for now. A per-deck "autoplay audio" option can come later if it gets annoying.
- `deck` stays a derived value (a hash of the source), so `GET /cards?deck=` filters in the API process, as `/cards/due` already does.
- The browser opens sorted by creation date, newest first.

## Left to the builder

- Copy, spacing and exact layout, following `DESIGN.md`.
- Whether the heatmap shows 365 days or only the months since the first review.
- Test split: API tests on PGlite as in `api/tests`, frontend tests next to the hooks and models.
