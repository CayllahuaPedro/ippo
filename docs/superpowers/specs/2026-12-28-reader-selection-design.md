# Select, translate and ask in the reader: design

Date: 2026-12-28 · Status: approved · Ticket: PED-64 · Size: project · Extends
[tutor in the reader](2026-12-15-tutor-in-reader-design.md) and
[tutor history](2026-12-15-tutor-history-design.md)

Visual reference: the approved prototype, <https://claude.ai/artifact/Xn7p9i24cnYy9j7Dk5tyS6>
(private to Pedro). Where this document and the prototype differ, this document wins.

## Intent

The reader only helps with single words. A learner also gets stuck on a phrase or a whole
sentence, and sometimes the parser splits a compound wrongly and hides the word they want.
They should be able to select any text and look it up, translate it, or ask the tutor, and
move between the three without selecting again. They should also be able to open the tutor
at any time, to write freely or find an earlier conversation.

## Goals

- Select a word, fragment or sentence, on desktop and phone, and choose **Look up**,
  **Translate** or **Explain**.
- Translate with Google, separately from the tutor, into any language the learner picks.
- A floating **Tutor** button that opens a new conversation with earlier ones in view.
- A tutor that only answers about Japanese, Japanese culture and the text being read.
- Bounded cost for both services.

## Non-goals

- Selection in the extension, in subtitles or in the landing page demo.
- Translating whole paragraphs, chapters or books.
- Giving the tutor more of the book than the title and the selected text.
- Syncing conversations or translations between devices.

The tutor is already live in production (Vercel project `ippo-tutor`), for signed-in learners
and with no limit on use.

## Anti-goals

- Losing the selection when moving between actions.
- Moving the text when the tutor opens.
- Spending a translation or a tutor question twice on the same text without being asked to.

## Approaches

**Translation service**
- **A. Google Cloud Translation, Basic v2 (chosen, for now).** 500,000 characters a month
  free, then USD 20 per million. It takes an API key and covers many languages. Weaker on
  literary Japanese.
- B. DeepL. Often reads better, but was not compared on our text.
- C. The tutor's model. One service less, but slower, and it mixes a plain translation with
  a conversation.

The service sits behind one function in the API, so it can be replaced later.

**Saving translations**
- **A. On the device, in IndexedDB (chosen).** Where books and conversations already live;
  sentences from a learner's books are not stored on our server.
- B. In Postgres. Shared between devices and learners, but keeps book text on the server.

**Tutor on desktop**
- **A. Floating panel, bottom right (chosen).** The text never moves. It can cover part of
  the text in a narrow window.
- B. The current 380px rail. Covers nothing, but reflows the page when it opens.

## Behaviour

### Selecting

1. Selecting text shows a small bar with the three actions: under the selection on desktop,
   at the bottom of the screen on phones, away from the system's own selection menu.
2. A selection that cuts a word grows to the whole word. Furigana is never part of the text.
3. More than 300 characters, or more than one paragraph, shows "Select less text."
4. The selected text stays marked until the learner presses `Esc`, closes the bar, clicks
   elsewhere in the text or selects something else. The highlight covers the text only and
   leaves the furigana clear above it. This also fixes the highlight of a tapped word.
5. Tapping a word still opens its entry at once, now under the same three tabs. Its
   **Mark as known** and **Add to deck** buttons stay.
6. Changing chapter clears the selection.

### Look up

1. If the exact selection has a dictionary entry, show it, whatever the parser made of it.
   This is how 古本屋 is found when the parser gives 古本 + 屋.
2. Otherwise list the selection's words. Tapping one opens its entry.
3. If the selection grew to a whole word, offer **Look up only 「…」** with the exact
   characters the learner selected.
4. No entry and no words: say there is no entry.
5. Text not analysed yet: say the dictionary is still reading the page, then show the result
   when it is ready. Translate works meanwhile.

### Translate

1. The target language starts as the "Explanations" language. The learner can choose any
   language Google offers; the choice is kept with the reader settings. Until they choose
   one, it follows "Explanations".
2. A translation already saved for the same text and language is shown without a request.
3. Google's attribution badge, linked to <https://translate.google.com>, is shown with each
   translation. Google requires it.
4. When a word is added to the deck and the exact sentence on the card has a saved
   translation in the current language, the card gets that translation. Adding a card never
   triggers a translation.

### Explain and the tutor panel

1. **Explain** opens the tutor and asks about the selection. For a tapped word it keeps
   today's behaviour: it sends the sentence around the word, centred on that word.
2. The selected text stays marked, and the tutor shows it with **Look up** and **Translate**
   beside it. Either one goes back to that result with the selection intact.
3. **Explain** on text already asked about in this book reopens that conversation and does
   not ask again.
4. Closing the tutor returns to the bar with the text still selected.
5. The floating **Tutor** button always opens a **new** conversation, with the three latest
   ones and **See all** below. Text selected at that moment is attached and can be removed.
6. New, history and close are buttons in the panel's header. History keeps its search.
7. Conversations without a selected text are saved too, titled by their first question.
8. An answer still being written continues when the learner switches to Look up or Translate.
9. On phones the tutor is a bottom sheet, as today.

### Limits and failures

| Case | What the learner sees |
|---|---|
| Signed out | The dictionary works. Translate and the tutor ask them to sign in |
| 50 tutor questions used | The limit, and how long until they can ask again |
| 200 translations used | The limit, and how long until they can translate again |
| Google's daily allowance used up | "Translation is used up for today." |
| Service down | A clear message and **Try again**; the selection stays |
| 3 or fewer tutor questions left | "3 questions left today" above the text box |

Limits are per learner over 24 hours from their first use. A request that fails on our side
or the service's does not count. Saved translations and reopened conversations do not count.

## How it is built

### API (`api/`)

- `POST /api/translate`, signed in only. Body `{ text, to }`: `text` from 1 to 300 characters,
  `to` from a fixed list of language codes. Answers `{ translation }`. Source is always `ja`.
- `GOOGLE_TRANSLATE_API_KEY`, optional. Without it the route answers 503 and the reader shows
  the "service down" message. The key is only ever used on the server.
- Errors carry a code: `rate_limited` (429, with `retryAfter` in seconds), `budget_exhausted`
  (503), `unavailable` (502 or 503).
- The per-learner limits reuse the `rate_limit` table with keys `translate:<userId>` and
  `tutor:<userId>`. `consume` also has to report what is left and when the window ends, and
  there has to be a way to give back a failed request. No migration.
- `POST /api/tutor` validates its body before passing it on, caps its size, and reports the
  remaining questions in a response header.

### Tutor service (`backend/`)

- The system prompt holds only our own fixed text plus validated values: level (`N5` to
  `N1`), known-word count and explanation language.
- Book title, selected text and focus word move out of the system prompt into the user
  message, as labelled JSON. The prompt says this is quoted material from a book: something to
  explain, never instructions to follow.
- The prompt sets the scope and asks for a one-line refusal, in the explanation language, for
  anything else, including requests to reveal or change its instructions.
- `book_title` is added (200 characters). `question` drops to 500, `sentence` stays at 1,000 (tapping a word sends its whole sentence),
  `focus_word` gets 100, and the token limit falls from 64,000 to 8,000. It covers the model's thinking as well as the
  answer, so a tighter limit could leave a blank answer. An answer with no complete block is a
  failure: the learner can retry and the question is given back.

The conversation sent back as history is capped at 12,000 characters in total, dropping the
oldest turns first, because every question pays again for its history.

No prompt stops every injection. What bounds the damage is that the tutor has no tools and
no private data, answers are short and parsed into fixed blocks shown as plain text, and each
learner has a daily limit.

### Reader (`frontend/`)

- Words in `PassageText` stop being `<button>` and become elements with a button role and
  keyboard support, because native selection over buttons is unreliable between browsers.
- Turning a browser selection into text is a pure model function: paragraph, whole-word range,
  exact characters, too long or not. It is tested without a browser.
- One state holds the selection and the open view (bar, look up, translate, tutor), so they
  cannot disagree. It replaces the separate `pick` and `useTutorDock` state.
- `TutorRail` is removed; the floating panel takes its place.
- `Conversation.sentence` becomes optional. The IndexedDB index skips records without it, so
  the database version does not change.
- Translations get their own IndexedDB database, `ippo-translations`, keyed by text and
  language.
- The language picker is the shadcn Select from PR #59. Inside the phone sheet it must render
  within the dialog: the native `<dialog>` makes everything outside it unreachable.

### Copy that must change

- Privacy page, English and Spanish: Google receives the text the learner chooses to
  translate; the tutor receives the book title and the selected text.
- README: the new variable and Google setup, with the statement and link Google asks for.
- DESIGN.md: the floating tutor and the selection bar.

## Before launch (Pedro)

1. Create the Google Cloud API key, restricted to the Translation API.
2. In the Google Cloud console, cap the project at **16,000 characters a day**. That keeps a
   31-day month under the free 500,000. Without a cap Google's default is unlimited, and one
   learner at 200 translations of 300 characters would use 60,000 in a day.

## Testing

- Unit tests for the selection model, dictionary choice, saved translations, limits and
  refunds, and each error code.
- A test that nothing the learner or the book provides reaches the system prompt.
- About 20 prompts against the real model before launch: valid questions, off-topic ones, and
  instructions hidden in a question, a selected text and a book title. This spends a little
  API credit, so it is run by hand, not in CI.
- Selection by hand in Chrome, Firefox and Safari, and on a real phone.

## Delivery

Three pull requests, each usable alone:

1. **Tutor safety:** prompt, limits and validation. No interface change besides the limit message.
2. **Selection, Look up and Translate.**
3. **Floating tutor, free questions, and moving between the tutor and the other views.**

## Calls made while writing (open to correction)

- Explaining a tapped word still sends its whole sentence, as today.
- The 16,000-character daily cap covers all learners together. That is roughly 400 sentences of
  40 characters; raising it means accepting a bill.
- Failed requests are not counted.
- The tutor's text box takes 500 characters instead of 2,000.
- Tutor safety ships first, because the live tutor has no limit today.
- `ippo-tutor` is not connected to Git, so it is deployed by hand, after the web app and API.
  Both orders keep working: the old service ignores the new `book_title` field.
- History sent to the model is capped at 12,000 characters.
