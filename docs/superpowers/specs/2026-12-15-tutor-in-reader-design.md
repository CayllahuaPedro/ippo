# Tutor in the reader — design

Date: 2026-12-15 · Size: small-to-medium change

## Intent

While reading a book in the Ippo reader, the dictionary explains words but not
structures (今しかない, 〜ならば). The learner wants a plain-language explanation of
*the sentence they are stuck on*, without leaving the page or typing it out.

The tutor backend works against a real model (Haiku 5.5, first real answer on
2026-12-15). What is missing is the path from the reader to it: today the tutor
lives on a standalone `/tutor` page fed by fixtures (a story that does not
exist, canned suggestions), and the learner has to paste the sentence by hand.

## Goals

- One tap from a word to an explanation of the sentence it sits in.
- Follow-up questions about that same sentence.
- Explanations in the learner's chosen language (Spanish or English), Spanish
  by default.

## Non-goals

- Tutor in the Chrome extension, or a free-standing chat outside the reader.
- Selecting an arbitrary span of text to explain (approach B, possible later).
- Deploying the Python backend; the tutor stays local-only for now.

## Anti-goals

- Any fixture or canned content presented as if it were real.

## Approaches

- **A. "Explain this sentence" from the word popup — chosen.** One tap sends the
  sentence and the tapped word; the tutor panel opens and answers without the
  learner typing. Trade-off: it explains the whole sentence even when the doubt
  is one fragment.
- B. Select a fragment and explain it. More precise for multi-word grammar, but
  selecting tokenised text on a phone is awkward and costs more to get right.
- C. Always-open chat beside the text. Closest to today, but makes the learner
  type and takes reading space.

## Decisions

1. **Entry point.** The word popup's tutor button becomes "Explain this
   sentence". It opens the tutor panel — the existing `TutorRail` on desktop,
   the existing `Sheet` on phones — and sends a first question immediately.
2. **What is sent.** The backend `TutorAsk` gains `sentence` (the sentence around
   the tapped word, from the existing `sentenceAt`, the same one mining uses)
   and `explain_in` (`"es" | "en"`). `focus_word` stays. The system prompt tells
   the model to explain that sentence's grammar, centred on the tapped word,
   and to write prose and example glosses in `explain_in`.
3. **Memory within a sentence.** A conversation is about one sentence. The
   frontend sends the earlier turns of that conversation with each follow-up,
   so the model sees them as message history. Tapping a word in a *different*
   sentence starts a new conversation.
4. **Language setting.** "Explanations" (Español / English) is added to the
   reader's existing display options, stored with the other reader settings,
   default Español.
5. **Removing fakes.** Delete the `/tutor` page and its nav entry, the tutor
   fixtures (seed thread, canned suggestions) and the canned-answer mock in
   `stream.ts`. When `NEXT_PUBLIC_TUTOR_API` is unset (production today), the
   reader hides the tutor button instead of answering with canned text.

## Left to the builder (my calls, open to correction)

- How many earlier turns to send (all of them is fine: a sentence thread is
  short, and Haiku 5.5 is cheap).
- Exact wording of the first, automatic question and of the button label.
- The learner level keeps coming from the existing `learner` fixture (N4) until
  there is a real learner model; it is not displayed.
- Whether the landing page's static reader demo keeps a tutor button (it does
  not call the tutor; leave it as is).
