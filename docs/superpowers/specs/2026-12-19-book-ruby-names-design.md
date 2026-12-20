# Book names from ruby (PED-63)

## Problem

Invented names are in no dictionary. kuromoji splits 斧乃木余接 into
`斧 / 乃木(固有名詞) / 余(接尾) / 接(サ変接続)`; JMnedict knows 斧乃木 but not
余接, so PED-36 joins only 斧乃木 and 余接 keeps the wrong reading ヨセッ.
Novels put ruby on a name the first time it appears, so the book already holds
the reading.

## Design

1. **Collect.** `extractRubyReadings(doc)` (books/model/xhtml-text) walks each
   `<ruby>` and pairs its whole base text with its whole reading (several
   `rb`/`rt` pairs inside one element are joined; `rp` is skipped). A pair is kept
   when the base has kanji and the reading is all kana. The first reading of a
   base wins. `parseEpub` returns them as `ParsedBook.names`
   (`Record<base, hiragana>`); TXT books get `{}`.
2. **Store.** `Library.add` keeps them on the `Book` record as `names`. Books
   imported before this change have no field and behave as today, so no IndexedDB
   migration is needed.
3. **Read a name.** `bookNameReading(form, names)` (extension core/properNames)
   reads a form as one ruby base or as a run of adjacent ones
   (斧乃木 + 余接 → おののぎよつぎ), because a book usually puts surname and given
   name in separate `<ruby>` elements.
4. **Look up first.** The `find-names` message carries the book's names.
   `findNames` reads each candidate from the book first, and keeps it unless
   JMdict has that form **with that reading**; otherwise it falls back to
   JMnedict as before. Book names answer even while JMnedict is still
   importing. Since `mergeNames` takes the longest window `found` names,
   斧乃木余接 now wins over JMnedict's 斧乃木.
5. **Plumbing.** `JpEngine.analyze(text, names?)`;
   `useChapterAnalysis(texts, start, names)`; `BookReader` passes `book.names`.
   The name card already falls back to the token's reading, so the popup shows
   おののぎよつぎ with no further change.

## Why the JMdict check runs at lookup, not import

The issue asks to drop pairs whose base text has a JMdict entry with that
reading. On import the JMdict database may not be installed yet (it downloads
the first time the reader opens), so the check runs in `findNames`, which
already has the database. The outcome is the same: a ruby'd common word never
turns into a name.

## Limits

- Reader only: subtitles have no ruby.
- A name is joined only where the tokenizer tags one of its pieces 固有名詞
  (the existing `nameCandidates` windows). 余接 written alone, with no
  proper-noun piece, keeps today's split.
- Books that never put ruby on names keep today's behaviour.
