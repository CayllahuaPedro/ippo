# 🇯🇵 Ippo

**Comprehensible-input Japanese learning that models _you_, not just the text.**

_Ippo_ (一歩) means "one step": every text one step past what you already know.

> Every Japanese learning tool treats difficulty as a property of the text — "this article is N3."
> It isn't. Difficulty is a function of **the learner × the text**.
> Ippo models the learner first, then uses that model to decide what you read, what is worth
> mining, and how the AI tutor explains things to you.

**Live demo:** [ippo-blond.vercel.app](https://ippo-blond.vercel.app)

[![CI](https://github.com/CayllahuaPedro/ippo/actions/workflows/ci.yml/badge.svg)](https://github.com/CayllahuaPedro/ippo/actions/workflows/ci.yml)
![status](https://img.shields.io/badge/status-active%20development-orange)
![python](https://img.shields.io/badge/python-3.11%2B-blue)
![next.js](https://img.shields.io/badge/Next.js-15-black)
![license](https://img.shields.io/badge/license-AGPL--3.0-green)

---

## Status

This README describes **what the code does today**, not what the project intends to become.
The learning loop works end to end — read a book, look up a word, ask the tutor, mine a card,
review it — and it is deployed. Retrieval, the server-side learner model and three of the
FastAPI routes are not built.

| Area | State |
| --- | --- |
| Deployment — web app and `api/` on Vercel with Neon Postgres, tutor as its own Vercel FastAPI project | **Working** ([live](https://ippo-blond.vercel.app)) |
| Landing in English and Spanish, privacy page, waitlist behind `WAITLIST_OPEN` with spam protection | **Working** |
| Accounts — Google sign-in on the web, the same session in Ippo for Chrome (Better Auth) | **Working** |
| Book reader — import EPUB/TXT, kept on the device, tokenization, JMdict lookups, multi-word expressions, pitch accent, known/unknown words | **Working** |
| Tutor in the reader — explains the sentence under a tapped word, in the learner's language, with furigana | **Working** (signed-in only, needs `ANTHROPIC_API_KEY`) |
| Select any text in the reader — look it up, translate it or ask the tutor about it | **Working** (translation is signed-in only, needs `GOOGLE_TRANSLATE_API_KEY`) |
| Floating tutor — ask freely at any time, with or without selected text | **Working** (signed-in only) |
| Tutor history — every conversation, kept in IndexedDB, searchable across books | **Working** |
| Mining and SRS — `POST /cards` from the reader and the extension, FSRS scheduling on the server | **Working** |
| Review — deck list, deck overview, per-deck options, Anki-style queue counts and interval previews, word and sentence audio, study day starting 04:00 local time | **Working** |
| Card browser and statistics — search, deck and flag filters, a year of reviews, the next 30 days, true retention | **Working** |
| Discover — a curated start-here sequence of free resources for absolute beginners | **Working** (static, not personalised yet) |
| Vocabulary-difficulty estimator — weak supervision + abstention | **Working** (offline, CPU-only) |
| Ippo for Chrome — furigana, pitch-accent colouring, YouTube dual subtitles, mining | **Working** (see [extension/](extension/README.md)) |
| CI — GitHub Actions, per-unit jobs on pull requests and pushes to `main` | **Working** (see [`ci.yml`](.github/workflows/ci.yml)) |
| Known words on the server | **Not built** — they stay on the device today |
| `POST /classify`, `GET /mining/queue`, `GET /progress` (FastAPI) | **Stub** |
| Retrieval / embeddings (ChromaDB) | **Not built** |
| Fine-tuned JLPT BERT | Roadmap — see [Roadmap](#roadmap) |

---

## What works today

### 1. The learning loop

1. **Import a book.** EPUB and TXT are parsed in the browser and kept in IndexedDB; nothing is
   uploaded. The library shows them as a shelf of covers with a contents menu per book.
2. **Read it.** The web app shares the extension's Japanese pipeline: kuromoji tokenization
   (its dictionary served from the app's own origin), JMdict lookups that merge multi-word
   expressions such as `しかない`, and pitch accent named per part as heiban, atamadaka,
   nakadaka or odaka. Unknown words get a faint underline; known words stay on the device.
3. **Ask the tutor.** From the word popup, the tutor explains the sentence under the tapped word
   in the language the learner picks, with furigana that follows the reader's setting. The
   floating **Tutor** button opens a new conversation at any time, with the latest ones below it.
4. **Mine the word.** One click creates a card through `POST /cards`, from the reader or from
   Ippo for Chrome.
5. **Review it.** Cards are grouped into decks by their source. A deck opens on an overview with
   today's counts; studying it feels like Anki — queue counts, a progress line, an answer bar with
   interval previews, and an optional per-card timer. FSRS schedules every answer on the server,
   new cards per day are limited per deck, and the study day starts at 04:00 in the learner's
   time zone.

`frontend/src/features/{books,reader,tutor,review,discover,landing,auth}/` are self-contained
features with an explicit public surface (`index.ts`), and **`dependency-cruiser` enforces the
boundaries** through `bun run check`, which CI runs on every pull request that touches
`frontend/`.

### 2. Streaming tutor

`POST /tutor` streams an answer as server-sent events. The model is asked for JSON Lines — one
object per line — so each block can announce itself and stream its prose while the rest of the
object is still being written:

```
BlockStart(kind="prose") → BlockDelta("It adds") → BlockDelta(" direction.") → BlockEnd(block)
```

The interesting part is what happens when the model misbehaves. Validation and streaming pull
against each other — half an object cannot be validated — so they are **separated in time instead
of traded off**. Deltas are unvalidated text, shown immediately and explicitly not trusted.
`BlockEnd` carries the block only after the full line parsed and passed the Pydantic schema. A
block that opened and then failed is withdrawn with `BlockDrop`, so nothing half-formed stays on
screen. Deltas are text to show; the `end` is the authority.

Japanese is deliberately **not** streamed: a sentence reads as a unit, and watching
`色が消えていった` assemble itself character by character helps nobody read it.

The browser never talks to the model's service directly. It calls `POST /api/tutor`, which
requires a signed-in session and forwards the request to the FastAPI service with a shared
secret (`TUTOR_URL`, `TUTOR_SECRET`); the FastAPI service rejects any request without it. An
answer that broke off, or a conversation deleted mid-stream, is never kept in history.

Each learner has 50 questions a day, counted in Postgres from the first one; a question the
tutor fails to answer is given back. The tutor answers only about Japanese, Japanese culture and
the text being read. Book text never enters the system prompt: it travels in the user message as
quoted JSON. `python -m evals.tutor_scope`, run from `backend/`, checks this against the real
model; it spends API credit, so CI does not run it.

The tutor's Vercel project, `ippo-tutor`, is not connected to Git: merging a change to `backend/`
does not deploy it. Deploy the web app and API first, then the tutor by hand.

- `backend/app/services/tutor.py` — the event stream
- `backend/app/services/partial_json.py` — incremental string decoding
- `backend/app/models/tutor.py` — the contract the model's output is held to
- `backend/app/api/tutor.py` — SSE framing and the shared-secret check
- `api/src/routes/tutor.ts` — the signed-in gate and daily limit in front of it
- `frontend/src/features/tutor/model/conversation-store.ts` — history in IndexedDB

The learner's level and known-word count are injected into the prompt, which is what makes the
answers level-pinned. This is **prompt-level constraint, not retrieval** — see [Status](#status).

### 3. Vocabulary-difficulty estimator

Weak supervision over public JLPT vocab/kanji lists. Three numbers are computed and **never
fused**: an OOV rate that gates whether the sentence is inside the JLPT frame at all, a
content-word count that gates whether it is long enough to judge, and — only if both gates pass —
a level from cumulative coverage over the in-frame tokens.

When either gate fails the labeler returns `ABSTAIN` (`-1`) instead of the nearest level. A model
that guesses is worse than a model that says "this sentence is outside what I can judge", because
the guess is indistinguishable from a real answer downstream. `LabelResult` stores the
ingredients and `weak_label()` is a pure function of them, so a threshold can be re-decided
without re-tokenizing the corpus.

The gate itself was re-decided once: a flat corpus-wide abstention rate averaged two different
refusals (high-OOV text vs. sentences too short to judge), so the criterion became
"≤ 20% refusal on judgeable-length sentences (`n_content >= 3`)" — see
`docs/superpowers/specs/2026-08-03-short-sentence-gate-design.md`.

- `ml/nihon_ml/tokenize.py` — `fugashi` + UniDic tokenization, OOV frame classification
- `ml/nihon_ml/jlpt/labeling.py` — the gates and the abstention
- `ml/nihon_ml/jlpt/spotcheck.py` — scorer for the hand-labelled spot-check set
- `ml/scripts/` — fetch lists → build dataset → blind labelling → score

---

## Architecture

Five independently runnable units. In production the web app and `api/` ship as one Vercel
project (Next.js serves the Hono app under `/api`); the tutor is a second Vercel project.

```
frontend (Next.js 15)                      ── Vercel
  Landing (en/es) · Privacy · Sign-in
  Library + Reader ── books in IndexedDB, kuromoji + JMdict + pitch in the browser
  Tutor            ── history in IndexedDB
  Review           ── decks, overview, study
  Discover         ── curated start-here list
        │
        ▼  /api (same origin)
api (Hono, served by Next on Vercel · Bun locally)
  /api/auth/*        Better Auth, Google
  /api/cards         mine · search · edit · due
  /api/decks         list · options
  /api/reviews       FSRS scheduling · undo
  /api/stats         heatmap · forecast · retention
  /api/waitlist      behind WAITLIST_OPEN
  /api/tutor         signed-in gate ──┐
        │                             │ x-tutor-secret
        ▼                             ▼
  Postgres (Neon)            backend (FastAPI)  ── Vercel
                               /tutor     live  ──► Anthropic Claude API
                               /classify, /mining, /progress  stub

extension (Chrome MV3)
  web text · YouTube dual subs ──► tokenize ──► JMdict ──► pitch ──► furigana
  session from the web app ──► /api/cards  (Bearer)

ml (offline, CPU-only)
  fetch JLPT lists ──► tokenize ──► weak-label (OOV gate + length gate + ABSTAIN)
```

`CHROMA_PATH` exists as wiring for retrieval; nothing reads it yet.

---

## Run it

Prerequisites: Python 3.11+, Node 24, Bun 1.4+. Bun installs the JavaScript units as one
workspace from the repo root; Next.js and WXT still run on Node.

### Backend

```bash
cp .env.example backend/.env  # fill in ANTHROPIC_API_KEY (settings read backend/.env)
cd backend
python -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn app.main:app --reload
```

`/tutor` returns **503** with an explicit message when `ANTHROPIC_API_KEY` is unset — it does not
pretend to work. `GET /health` is always available.

### API

```bash
bun install                   # once, from the repo root
cd api
docker compose up -d          # local Postgres 17 on :5432
cp .env.example .env          # then fill in the Google client and the auth secret
bun run db:migrate
bun run dev                   # http://localhost:3001/api/health
```

**Every time you come back to it**, for example after a reboot, start Postgres before the API. The
container does not start on its own:

```bash
cd api
docker compose up -d
bun run db:migrate            # only when there are new migrations, e.g. after a git pull
bun run dev
```

If sign-in fails and the API logs `ECONNREFUSED`, Postgres is not running.

**Local and production databases are separate.** With `DATABASE_URL` set to
`postgres://ippo:ippo@localhost:5432/ippo`, the API uses the Postgres container; production and
Vercel previews use Neon. Users, cards and reviews are not shared between them. Check that value
before running `db:migrate`, which migrates whatever database it points to. Production migrations
run in the Vercel build.

Local data lives in a Docker volume: `docker compose stop` keeps it, `docker compose down -v`
deletes it.

The server validates its environment at startup and refuses to boot with a missing or malformed
variable, naming each one that failed:

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | A Google Cloud OAuth client of type *Web application*, with redirect URI `http://localhost:3001/api/auth/callback/google` |
| `BETTER_AUTH_SECRET` | At least 32 characters; signs session cookies. Generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | The API's own public URL |
| `WEB_ORIGIN` | The web app's origin; the only web origin CORS and Better Auth trust |
| `EXTENSION_ORIGIN` | The extension variant this API serves: `chrome-extension://gefjiofhffojfdnlieagklmjaembaolh` (dev) locally, `chrome-extension://ibeglecogkkpkmmgjmaoomcmajkoedgd` in production |
| `GOOGLE_TRANSLATE_API_KEY` | Optional. A Google Cloud API key for translating selected text; without it `POST /api/translate` answers 503 |
| `TUTOR_URL`, `TUTOR_SECRET` | Optional. The FastAPI tutor's URL and the shared secret (32+ characters) it expects; without them `POST /api/tutor` answers 503 |
| `WAITLIST_OPEN` | Optional. `true` makes `POST /api/waitlist` store sign-ups; anything else, or unset, keeps the waitlist closed |
| `TURNSTILE_SECRET_KEY` | Required while `WAITLIST_OPEN=true`. The secret of the [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) widget the landing's form renders; the API checks each sign-up's token with it before storing anything. Locally, use the test secret `1x0000000000000000000000000000000AA`, which accepts every token |

**Accounts.** [Better Auth](https://better-auth.com) runs inside the API with the Google provider
and the `bearer` plugin. The web app keeps the session as a cookie; after sign-in it hands the
session token to Ippo for Chrome through `externally_connectable`, and the extension sends it as
`Authorization: Bearer`. CORS answers only the web origin and the extension, and sign-in attempts
are rate limited per IP. `tests/isolation.test.ts` proves one user cannot read another user's
account or revoke their session; every route with user data adds a case there. `GET /health` answers `200` when Postgres responds and `503` when it does not,
re-checking on every request. Tests run against an in-memory PGlite database with the real
migrations applied, so `bun test` needs neither Docker nor a running Postgres.

`src/app.ts` builds the routes without touching Bun globals and exports `AppType`; the web app
and the extension import that type for a typed Hono RPC client. `src/server.ts` is the only Bun
entrypoint. After changing `src/db/schema.ts`, run `bun run db:generate` and commit the new file
under `drizzle/`.

### ML pipeline

```bash
cd ml
python -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/pytest
```

The BERT fine-tune lives behind the optional `bert` extra and is not part of the default install,
so Phase 0 stays light and CPU-only.

### Frontend

```bash
bun install                   # once, from the repo root
cd frontend
bun run dev                   # http://localhost:3000
```

Signing in and reviewing need the [API](#api) and its Postgres running too. To run both servers in
one terminal, start Postgres and then use tmux from the repo root:

```bash
tmux new-session -s ippo -c "$PWD/api" 'bun run dev; exec bash' \; \
  split-window -h -c "$PWD/frontend" 'bun run dev; exec bash'
```

To turn the tutor on, run the API with `TUTOR_URL` (the FastAPI service, e.g.
`http://localhost:8000`) and a shared `TUTOR_SECRET`, set the same secret in `backend/.env`, and
point the web app at the API in `frontend/.env.local`:

```
NEXT_PUBLIC_TUTOR_API=http://localhost:3001/api
```

Without `NEXT_PUBLIC_TUTOR_API` the tutor is left out of the reader entirely.

### Translation

Translation within Ippo is powered by Google Translate, through the
[Cloud Translation API](https://cloud.google.com/translate). To turn it on:

1. In a Google Cloud project with billing, enable the Cloud Translation API.
2. Create an API key and restrict it to that API.
3. In the API's quotas, cap the general model at **16,000 characters per day**. Budget alerts only
   warn; this quota is what stops the spending.
4. Set `GOOGLE_TRANSLATE_API_KEY` in `api/.env`, and in the web app's Vercel project for production.

Each learner gets 200 translations over 24 hours. A translation is kept in the browser, so asking
for the same text again costs nothing, and a failed one is not counted.

> THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE. GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.

### Chrome extension

```bash
bun install                   # once, from the repo root
cd extension
bun run build:dict            # needs the raw dictionary sources, see extension/README.md
bun run build:dev             # against localhost: load extension/.output/chrome-mv3-dev
bun run build                 # against production: load extension/.output/chrome-mv3
```

### Tests

```bash
cd backend  && .venv/bin/python -m pytest
cd ml       && .venv/bin/python -m pytest
cd api      && bun run typecheck && bun test   # no Postgres needed
cd frontend && bun run check                   # typecheck + lint + arch lint + tests
cd extension && bun run typecheck && bun run test
```

---

## Design decisions worth reading

- **Abstention over a guess.** The labeler refuses to label text outside the JLPT frame or too
  short to judge. `ml/nihon_ml/jlpt/labeling.py`
- **`end` is the authority.** Streamed deltas are for the eye; only a schema-validated block is
  rendered as fact. `backend/app/services/tutor.py`
- **Fail loudly, not silently.** Unset API key or tutor service → 503 with a reason; an
  unreachable tutor → 502. `backend/app/api/tutor.py`, `api/src/routes/tutor.ts`
- **The model sits behind the login.** Only the API holds the tutor's secret, so only a
  signed-in learner's request reaches the model. `api/src/routes/tutor.ts`
- **Your books stay on your device.** EPUB parsing, tokenization and lookups run in the
  browser. `frontend/src/features/books/`
- **Boundaries as executable rules.** Feature isolation is checked by `dependency-cruiser`, not by
  convention. `frontend/.dependency-cruiser.cjs`

---

## Roadmap

Not built. Listed so the gap between this repo and the product is explicit.

- **Retrieval for the tutor** — ChromaDB + `intfloat/multilingual-e5-base` embeddings over the
  passage, replacing today's direct prompt with grounded retrieval.
- **Learner model on the server** — known words, reading history and progress in Postgres,
  shared by the web app and the extension.
- **Personalised Discover** — rank texts by the learner × text difficulty instead of a fixed list.
- **Auto-mining engine** — surface 1T sentences (exactly one unknown word), ranked by corpus
  frequency, into the SRS.
- **Fine-tuned JLPT classifier** — `cl-tohoku/bert-base-japanese-v3` trained on the weak-labelled
  dataset, to generalize past the lookup teacher.
- **Grammar-point detector** — the second difficulty axis: which Genki/Bunpro points a sentence
  contains.

---

## Why I built this

I've spent ~5 years learning Japanese through comprehensible input. The tools exist — Migaku,
Anki, Yomitan — but they all hand the hard decisions back to the learner: _what's at my level?
what's worth studying? what does this actually mean, in words I already know?_ Ippo is me
handing that problem to a model — the same problem I had myself.

---

## License

AGPL-3.0 — see [LICENSE](LICENSE). You're free to use, study and modify this code, but any
derivative — including a hosted/SaaS version — must be released under the same license.

**Built by Pedro Cayllahua** · Full-Stack Engineer
