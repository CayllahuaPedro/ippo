# Tutor History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep every tutor conversation in IndexedDB, reopen it when the same sentence is tapped again, and let the learner search all conversations across books from the tutor panel.

**Architecture:** A small IndexedDB store (`ippo-tutor`) inside the tutor feature, following the `openLibrary` pattern. `useTutorChat` takes the store and persists a conversation when an answer completes. A history view inside `TutorPanel` lists and filters conversations with a pure search function.

**Tech Stack:** Next.js + React 19, TypeScript, Vitest + Testing Library, fake-indexeddb, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-15-tutor-history-design.md`

## Global Constraints

- Work in `/home/peter/projects/ippo-worktrees/tutor-in-reader/frontend`. Gate: `bun run check` (typecheck, lint, lint:arch, test) passes after every task.
- Database name `ippo-tutor`, version 1, store `conversations`, keyPath `id`, index `bookSentence` on `["bookId", "sentence"]`.
- Hooks live in `.ts` files, never `.tsx`. JSX goes in components.
- No redundant comments. Tailwind conditional classes use `cn(...)`, not template literals.
- Code outside `features/tutor` imports only from `@/features/tutor` (its `index.ts`).
- UI copy is English, matching the existing tutor panel.
- When `tutorAvailable` is false, nothing of the tutor or its history renders. That already holds because `ExplainButton` hides the entry point; do not add any other entry point.
- Commits: conventional commits, no AI attribution lines.

## Review Focus

1. **Answer breaks off or is cancelled** → nothing is saved; an existing record keeps its last complete turns. Test in Task 3.
2. **Same sentence in two different books** → two separate conversations; reopening uses `bookId` + `sentence`, never `sentence` alone. Test in Task 1.
3. **IndexedDB unavailable or fails to open** (private mode, quota) → the tutor still works without history; no thrown error reaches the reader. Test in Task 3.
4. **Search with Japanese text, mixed case Latin, or a blank query** → a blank query lists everything; a match on any turn text counts. Test in Task 2.
5. **Opening an old conversation while an answer is streaming** → the in-flight answer is cancelled and does not land in the opened conversation. Test in Task 3.

---

### Task 1: Conversation store

**Files:**
- Move: `src/features/books/model/idb.ts` → `src/lib/idb.ts` (update the imports in `known-words-store.ts` and `library-store.ts`)
- Create: `src/features/tutor/model/conversation-store.ts`
- Modify: `src/features/tutor/types.ts` (add `Conversation`)
- Test: `src/features/tutor/model/conversation-store.test.ts`

**Interfaces:**
- Produces, in `types.ts`:
  ```ts
  export type Conversation = {
    id: string;
    bookId: string;
    bookTitle: string;
    sentence: string;
    focusWord?: string;
    explainIn: ExplainLanguage;
    turns: TutorTurn[];
    createdAt: number;
    updatedAt: number;
  };
  ```
- Produces, in `conversation-store.ts`:
  ```ts
  export type ConversationStore = {
    find(bookId: string, sentence: string): Promise<Conversation | null>;
    list(): Promise<Conversation[]>;            // newest updatedAt first
    save(conversation: Conversation): Promise<void>; // put (insert or replace)
    remove(id: string): Promise<void>;
  };
  export function openConversations(options?: { factory?: IDBFactory; name?: string }): Promise<ConversationStore>;
  ```
  Timestamps and ids are set by the caller (Task 3), so the store needs no `now` or `newId`.

- [ ] **Step 1: Move `idb.ts` to `src/lib/idb.ts`, fix the two imports, run `bun run test src/features/books` → PASS.**
- [ ] **Step 2: Write the failing tests** with `new IDBFactory()` from fake-indexeddb, as in `library-store.test.ts`:
  - `starts empty`: `list()` → `[]`.
  - `finds a conversation by book and sentence`: save one for `book-1` / `今しかない。`, `find("book-1", "今しかない。")` returns it with its turns.
  - `keeps the same sentence in two books apart`: save for `book-1` and `book-2` with the same sentence; `find("book-2", …).id` is the second one's id; `find("book-3", …)` → `null`.
  - `lists newest first`: three records with `updatedAt` 1, 3, 2 → ids in order 3, 2, 1.
  - `replaces a record saved again with the same id`: second save with more turns → `list()` has length 1 and the longer turns.
  - `removes a conversation`: after `remove(id)`, `find` → `null` and `list()` → `[]`.
- [ ] **Step 3: Run `bun run test src/features/tutor/model/conversation-store.test.ts`** → FAIL (module not found).
- [ ] **Step 4: Implement `openConversations`** with the constants from Global Constraints and `request`/`done` from `@/lib/idb`. `find` reads the `bookSentence` index with `[bookId, sentence]`. `list` sorts in memory.
- [ ] **Step 5: Run the test** → PASS. Run `bun run check` → PASS.
- [ ] **Step 6: Commit** `feat(frontend): store tutor conversations in IndexedDB`

### Task 2: Search over conversations

**Files:**
- Create: `src/features/tutor/model/search-conversations.ts`
- Test: `src/features/tutor/model/search-conversations.test.ts`

**Interfaces:**
- Consumes: `Conversation` (Task 1).
- Produces: `export function searchConversations(conversations: Conversation[], query: string): Conversation[]`. It keeps the input order.

- [ ] **Step 1: Write the failing tests**:
  - `returns everything for a blank query`: `"  "` → the same array, same order.
  - `matches the sentence`: `"しか"` finds the conversation whose sentence is `今しかない。`.
  - `matches the focus word`.
  - `matches a learner question and tutor prose or example text`: queries hitting a `learner.text`, a `prose.text`, an `example.japanese` and an `example.gloss` each return that conversation.
  - `ignores case in Latin text`: `"NARABA"` matches gloss `"naraba means if"`.
  - `returns nothing when no field matches`.
- [ ] **Step 2: Run it** → FAIL.
- [ ] **Step 3: Implement it.** Trim the query, lowercase both sides, then substring-match over sentence, focus word and every turn's text fields. No kana/kanji normalisation (the spec's call).
- [ ] **Step 4: Run it** → PASS. `bun run check` → PASS.
- [ ] **Step 5: Commit** `feat(frontend): search tutor conversations across books`

### Task 3: Persist and reopen in `useTutorChat`

**Files:**
- Create: `src/features/tutor/hooks/use-conversation-store.ts`
- Modify: `src/features/tutor/hooks/use-tutor-chat.ts`
- Modify: `src/features/tutor/index.ts` (export `Conversation`, `useConversationStore`)
- Test: `src/features/tutor/hooks/use-tutor-chat.test.ts` (extend)

**Interfaces:**
- Consumes: `ConversationStore`, `Conversation` (Task 1).
- Produces:
  - `useConversationStore(open?: () => Promise<ConversationStore>): ConversationStore | null`. It opens once on mount, defaulting to `openConversations`. While it is opening, or if opening rejects, it returns `null`, and on rejection it logs nothing to the user.
  - `TutorTopic` becomes `{ bookId: string; bookTitle: string; sentence: string; focusWord?: string }`.
  - `useTutorChat(learner, store: ConversationStore | null)`. `TutorChat` gains `open(conversation: Conversation): void`, which shows a stored conversation and makes it current.
  - Behaviour:
    - `explain(topic)`: if `store` finds `[topic.bookId, topic.sentence]`, show its turns and do **not** call `streamTutor`. Otherwise behave as today, with a fresh conversation id.
    - When an answer completes without an error or an abort, save `{ id, bookId, bookTitle, sentence, focusWord, explainIn, turns, createdAt, updatedAt: Date.now() }`. `createdAt` is kept from the first save, and `turns` holds only complete turns.
    - `open` and `explain` abort any in-flight answer first, as `ask` already does.
    - With `store === null`, everything works as today and nothing is saved.

- [ ] **Step 1: Write the failing tests.** Use a real `openConversations({ factory: new IDBFactory() })` and pass it as the second argument. Update the existing `setup` and `TOPIC` to the new topic shape (`bookId: "book-1", bookTitle: "こころ"`).
  - `saves the conversation once the answer completes`: `explain(TOPIC)`, wait until `thinking` is false → `store.find("book-1", "今しかない。")` has 2 turns (learner and tutor) and the tutor block text is `"It adds direction."`.
  - `appends follow-ups to the same record`: after a `send("¿Y ないで?")` completes → same id, 4 turns, `createdAt` unchanged, `updatedAt` bigger.
  - `reopens a sentence already asked about without asking again`: save a record first, then `explain(TOPIC)` → `turns` equal the stored turns and `streamTutor` was not called.
  - `does not save an answer that breaks off`: the stream throws after one `delta` → `find` → `null`. With an existing record, the record keeps its earlier turns.
  - `open shows a stored conversation and cancels the answer in flight`: start a slow stream (`emitting(ANSWER, 20)`), call `open(stored)` → `turns` equal `stored.turns`, and after the stream would have finished they still do. `topic.sentence` is `stored.sentence`.
  - `works without a store`: `useTutorChat(LEARNER, null)` with `explain` → answer shows, nothing throws.
  - `useConversationStore returns null when opening fails`: `renderHook(() => useConversationStore(() => Promise.reject(new Error("blocked"))))` → stays `null`.
- [ ] **Step 2: Run `bun run test src/features/tutor/hooks`** → the new tests FAIL.
- [ ] **Step 3: Implement it.** Track the current conversation's `id` and `createdAt` in a ref, set by `explain` (found or new) and by `open`. Save after the `for await` loop finishes when the controller was not aborted, building the record from the final turns. Read them from the `setTurns` updater or from a ref kept in step with it; never from a captured `turns` (see the comment on `absorb`). Call `store.save` as fire-and-forget with a `.catch` that ignores failures.
- [ ] **Step 4: Run the hook tests** → PASS. `bun run check` → PASS (fix the `book-reader.tsx` type errors in Task 4 if typecheck runs there first; or do Step 1 of Task 4 here so the gate stays green).
- [ ] **Step 5: Commit** `feat(frontend): keep and reopen tutor conversations per sentence`

### Task 4: History view in the tutor panel and wiring in the reader

**Files:**
- Create: `src/features/tutor/hooks/use-tutor-history.ts`
- Create: `src/features/tutor/components/tutor-history.tsx`
- Modify: `src/features/tutor/components/tutor-panel.tsx`, `tutor-rail.tsx`
- Modify: `src/features/books/components/book-reader.tsx` (create the store, pass it and the book to the topic)
- Test: `src/features/tutor/components/tutor-history.test.tsx`, `src/features/tutor/hooks/use-tutor-history.test.ts`

**Interfaces:**
- Consumes: `ConversationStore`, `searchConversations`, `TutorChat.open`, `useConversationStore` (Tasks 1–3).
- Produces:
  - `useTutorHistory(store: ConversationStore | null, active: boolean): { query: string; setQuery(q: string): void; results: Conversation[]; remove(id: string): Promise<void> }`. It reloads `store.list()` each time `active` becomes true, and `results = searchConversations(list, query)`.
  - `TutorHistory({ history, onOpen }: { history: ReturnType<typeof useTutorHistory>; onOpen: (c: Conversation) => void })`.
  - `TutorPanel({ chat, store, className })`. It has a two-state view, `"thread" | "history"`, switched by a header button labelled `History` / `Back to conversation`. Opening a row calls `chat.open(c)` and switches to `"thread"`. `explain` from the reader always shows `"thread"`.

- [ ] **Step 1: Wire the reader.** `book-reader.tsx`: `const conversations = useConversationStore();`, then `useTutorChat(learnerArgs, conversations)`. The `onExplain` topic adds `bookId` and `bookTitle: book?.title ?? ""`. Pass `store={conversations}` through `TutorRail` and the phone `Sheet`'s `TutorPanel`. Run `bun run typecheck` → PASS.
- [ ] **Step 2: Write the failing tests.**
  - Hook: `reloads the list when it becomes active` (save after the first render, flip `active` false→true → the new record appears). `filters by query`. `remove deletes from the store and from results`.
  - Component, with a store seeded with two conversations from two books:
    - `lists conversations with sentence, book title and date`: both sentences and `こころ` / `坊っちゃん` are visible.
    - `filters as the learner types`: type `しか` into the `Search conversations` searchbox → only the matching row remains.
    - `shows an empty message when nothing matches`: `No conversations match.`. With an empty store: `No conversations yet.`.
    - `opens a conversation`: click a row → `onOpen` called with that conversation.
    - `deletes a conversation`: click its `Delete conversation` button → the row disappears.
  - Panel: `switches to history and back`, and `opening a row returns to the thread showing its sentence`.
- [ ] **Step 3: Run them** → FAIL.
- [ ] **Step 4: Implement it.** Rows are buttons. Show the date with `toLocaleDateString()`. The sentence uses `lang="ja"` and `font-jp`, like the panel's topic header. Use existing tokens (`border-hairline`, `text-muted`, `hover:bg-wash`) and the icon set in `@/components/ui/icons`.
- [ ] **Step 5: Run the tests** → PASS. `bun run check` → PASS.
- [ ] **Step 6: Check it by hand** with `bun run dev` and `NEXT_PUBLIC_TUTOR_API` set. Ask about a sentence, reload the page, tap the same sentence: the answer is back with no new request. Open History, search a word from the answer, open it. Repeat on a phone-width window (the sheet).
- [ ] **Step 7: Commit** `feat(frontend): browse and search past tutor conversations`
