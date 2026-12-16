# Tutor history — design

Date: 2026-12-15 · Size: small-to-medium change · Extends
[tutor in the reader](2026-12-15-tutor-in-reader-design.md)

## Intent

Today a tutor conversation lives only in React state: closing the tab, leaving
the book, or asking about another sentence throws it away. A learner who meets
a grammar point again (〜ならば) remembers asking about it before and wants to
find that explanation, even if it was in another book.

## Goals

- Every tutor conversation is kept on the device.
- Search all conversations, across every book, and reopen one.
- Tapping a sentence already asked about reopens that conversation instead of
  starting over.

## Non-goals

- General questions about the book. The tutor stays scoped to one sentence.
- Sync across devices. That comes later, as a Neon table behind the Hono API,
  probably together with syncing the library itself.
- Jumping from an old conversation back to its place in the book.

## Anti-goals

- A search that silently misses conversations from other books.

## Approaches

- **A. IndexedDB in the browser (chosen).** Same place the library and known
  words already live. No backend or migrations. Search runs in memory over all
  records. Trade-off: the history stays in one browser, the same as books today.
- B. Postgres (Neon) through the Hono API. Syncs across devices, but needs a
  table, routes, and auth for a tutor that is not deployed yet, and splits a
  book from its conversations.
- Ruled out: `localStorage` (about 5 MB, synchronous).

Scope chosen: search across **all** books, not only the current one, because
grammar points recur from book to book.

## Decisions

1. **Storage.** A conversation record holds `id`, `bookId`, `bookTitle`,
   `sentence`, `focusWord`, `explainIn`, `turns`, `createdAt` and `updatedAt`.
   It is keyed by `id`, with an index on `[bookId, sentence]` for reopening.
2. **When it saves.** The record is written when an answer completes. An
   answer that breaks off or is cancelled is not saved, which matches how the
   live thread already drops it.
3. **Reopening.** `explain(topic)` first looks up `[bookId, sentence]`. If a
   record exists it loads its turns and does not ask again. Follow-ups append
   to it.
4. **History view.** It sits inside the tutor panel (the rail on desktop, the
   sheet on phones), with a search box and a newest-first list. Each row shows
   the sentence, the book title and the date. Search is a case-insensitive
   substring match over the sentence, the focus word and the turns' text.
   Opening a row shows the conversation, and the learner can keep asking.
5. **Production.** When `NEXT_PUBLIC_TUTOR_API` is unset the tutor is hidden,
   and so is its history.

## Left to the builder (my calls, open to correction)

- A separate database (`ippo-tutor`) rather than bumping `ippo-library` to v2,
  so the tutor does not touch the library's schema. The store follows the
  existing `openLibrary` pattern (injectable `factory`, `now`, `newId`) so
  tests can run on fake-indexeddb.
- `bookTitle` is copied into the record, so a conversation stays readable after
  its book is removed. Removing a book keeps its conversations.
- A conversation can be deleted from the history list. There is no bulk clear.
- No kana/kanji normalisation in search for now: the text is matched as typed.
