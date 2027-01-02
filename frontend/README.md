# Ippo — Frontend

Next.js 15 (App Router) + TypeScript + Tailwind v4. Deployed on Vercel at
<https://ippo-blond.vercel.app>, serving the web app and the API on one domain; see
[Deploying to Vercel](#deploying-to-vercel).

```bash
bun install        # from the repo root: one workspace for frontend/ and extension/
bun run dev        # http://localhost:3000
bun run dev:lan    # also reachable from a phone on the same network
bun run build
bun run typecheck
bun run test       # vitest, tests live beside the code
bun run test:e2e   # a few browser tests against the production build
```

`test:e2e` needs the local Postgres from `api/compose.yaml` and, the first time,
`bunx playwright install chromium`. It builds the site over `.next`, so stop
`bun run dev` first, and serves it on port 3100 with its own database,
`ippo_e2e`. The dictionary is a one-word stand-in, and nothing outside that site
can be reached. Instead of Google, a test writes its session into that local
database; there is no endpoint for it.

## Structure

Code is organised by feature, in three layers, so logic can be proved without
mounting React:

```
src/features/<feature>/
├── model/       pure functions — no React, no DOM, no network
├── hooks/       React state and orchestration
├── components/  presentation
├── fixtures.ts  stand-in data this feature owns
├── types.ts
└── index.ts     the only entry point; nothing reaches past it
```

`model/` is the layer that earns the layout: `apply-event.ts` decides what a
reader sees mid-answer, `sse.ts` splits a byte stream that can cut anywhere,
`popup-position.ts` keeps the dictionary inside the pane, `settings-storage.ts`
rejects a stored value someone edited by hand. Each is a plain function with
its own tests, because a bug in any of them is invisible from the outside.

Shared code — `lib/`, `components/ui/`, `hooks/` — knows nothing about
features. That direction is one-way on purpose: shared code that reaches into a
feature cannot then be imported by it without a cycle.

### Enforced, not documented

```bash
bun run lint:arch   # dependency-cruiser
bun run check       # typecheck + lint + lint:arch + tests
```

[`.dependency-cruiser.cjs`](.dependency-cruiser.cjs) fails the build on: cycles,
shared code importing a feature, a feature reaching past another's barrel, a
route reaching past a barrel, `model/` importing React or a component, and a
hook importing a component.

Every rule was written after a real violation, and each was then verified by
committing that violation on purpose and watching the rule catch it — a rule
you have never seen fail is worth as much as a test you have never seen fail.
The cycle between the tutor panel and the shared fixtures was found this way,
not by review.

## The tutor

The chat is live: turns accumulate, the thread follows the newest answer, and a
word tapped in the reader can be handed to the tutor with its dictionary entry
as context. What is *not* live is the model behind it.

[`src/features/tutor/model/stream.ts`](src/features/tutor/model/stream.ts) is the single seam
between the tutor UI and the model. `streamTutor()` yields `start` / `delta` / `end` / `drop`
events, so English prose appears token by token behind a caret while a Japanese example
arrives whole — a sentence reads as a unit. The stand-in answers stream the same
way, so running without a backend is not a visibly worse demo.

Blocks are matched on the backend's index, never on array position: a dropped
block would otherwise shift every later block onto the wrong slot.

```bash
# frontend/.env.local
NEXT_PUBLIC_TUTOR_API=http://localhost:8000
```

With that set, questions go to the FastAPI backend. Without it the canned
answers stand in — **explicitly**: the
panel says so on screen, because a mock that silently impersonates the real
thing is how you ship a broken tutor without noticing.

State lives in [`src/features/tutor/hooks/use-tutor-chat.ts`](src/features/tutor/hooks/use-tutor-chat.ts),
which aborts an answer the learner has moved on from and distinguishes
`waiting` (nothing has arrived yet — show the dots) from `thinking` (the answer
is still growing).

## Sign-in

`/sign-in` signs in with Google through the `api/` service (Better Auth). The
header shows **Sign in** when signed out and the account picture, with a
sign-out menu, when signed in. Everything lives in
[`src/features/auth/`](src/features/auth/); the Better Auth client is
[`src/lib/auth-client.ts`](src/lib/auth-client.ts).

```bash
# frontend/.env.local (optional; these are the defaults)
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_EXTENSION_ID=gefjiofhffojfdnlieagklmjaembaolh
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
```

`NEXT_PUBLIC_TURNSTILE_SITE_KEY` is the waitlist form's Cloudflare Turnstile
site key. The default is Cloudflare's always-passing test key, which pairs with
the API's test secret; production needs a real widget for the site's domain.

After sign-in the web app hands the session token to Ippo for Chrome with
`chrome.runtime.sendMessage(NEXT_PUBLIC_EXTENSION_ID, …)`, and tells it to
forget the token on sign-out. Without the extension installed the call is a
no-op. The id above is the dev variant's (`bun run build:dev` in `extension/`);
production sets `NEXT_PUBLIC_EXTENSION_ID` to the production one.

The session is a cookie set by the API. The web app and the API are
same-site (`localhost`, or `ippo.<tld>` and `api.ippo.<tld>`), so the
browser sends it on every request with `credentials: "include"`. If the API is
down, the sign-in page says so instead of failing silently.

## Layout

One codebase, two shapes, switching at the `lg` breakpoint:

|                | Desktop                        | Phone                              |
| -------------- | ------------------------------ | ---------------------------------- |
| Sections       | Header nav                     | Bottom tab bar                     |
| Tutor          | Rail beside the passage        | Sheet, opened by a floating button |
| Dictionary     | Popup anchored to the word     | Sheet                              |
| Furigana, pair | Inline controls                | `Display` sheet                    |

Sheets are built on native `<dialog>` + `showModal()`, so the page behind one is
genuinely inert rather than merely covered. Because `showModal()` still runs
inside a `display:none` subtree, the phone-only sheets are mounted behind
[`useMediaQuery`](src/hooks/use-media-query.ts) in JS — hiding them with a
`lg:hidden` class alone would lock the body scroll on desktop.

## Design source

Implemented from the Claude Design project *Japanese learning app design*,
file `Reader Pairings.dc.html`. Tokens are mirrored verbatim from that
project's `_ds/organic-*/styles.css` into the `@theme` block of
[`src/app/globals.css`](src/app/globals.css).

### Pairings

The design ships three colour & type pairings of the same Reader — `1a Kōhi`,
`1b Washi`, `1c Sumi` — and states that only the ground, the accent voice and
the Japanese face change between them. They are therefore implemented as a
token swap (`data-pairing` on the app shell), not as three component trees.
`kohi` is the default: the Discover artboard is built in it.

### Reader controls

- **Mode** — `learn` / `book` / `dense` changes passage typography and column
  count. `dense` is the two-column setting from artboard 1c.
- **Furigana** — `hover` / `always` / `off`, the `furigana` prop from the
  design document. `hover` is the default so the eye trains on kanji first.

Both persist to `localStorage` and are read after mount, so SSR stays stable.

## Data

Everything renders from typed fixtures shaped like the responses the backend will serve. The
shared `learner` lives in [`src/lib/fixtures.ts`](src/lib/fixtures.ts); each feature owns its own
`fixtures.ts` for the data it renders.

| Fixture                          | Future endpoint |
| -------------------------------- | --------------- |
| `learner`                        | `/progress`     |
| `passage` word states            | `/classify`     |
| `comfortable` / `stretch`        | `/mining`       |
| `tutorThread`, `tutorSuggestions` | `/tutor`       |

There is no `/discover` or SRS endpoint yet — the Discover shelves are the
`/mining` selection re-ranked by expected comprehension.

Passage text uses a compact notation parsed by
[`src/features/reader/model/tokenize.ts`](src/features/reader/model/tokenize.ts):

```
朝|あさ の 電車|でんしゃ#known@densha は 静|しず/か#known@shizuka だった。
```

`kanji|reading` becomes ruby, `/` separates segments inside one word, `#state`
tags it against the learner model, and `@id` links a dictionary entry.

## Deploying to Vercel

The Next app serves the web app and the Hono API on one domain: the catch-all
route [`src/app/api/[[...route]]/route.ts`](src/app/api/[[...route]]/route.ts)
mounts `@ippo/api` under `/api`, against Neon Postgres.

- **Root Directory** `frontend`, with *Include files outside the root
  directory* on. [`vercel.json`](vercel.json) installs the whole bun workspace
  from the repo root (`bun.lock`) and builds with `bun run build`.
- **Node.js** 24.x (`engines.node`); the Neon driver needs the global `WebSocket`.
- **Environment** every variable in [`.env.example`](.env.example), with
  `NEXT_PUBLIC_API_URL`, `BETTER_AUTH_URL` and `WEB_ORIGIN` set to the site
  origin, and the Google OAuth redirect URI `https://<site>/api/auth/callback/google`.
- **Migrations** run in the production build (`vercel.json`), against
  `DATABASE_URL_UNPOOLED` when Neon provides it. Preview builds skip them.
  To run them by hand: `cd api && DATABASE_URL=<neon direct url> bun run db:migrate`.
- **Reader assets**: the dictionary is not built on Vercel (it comes from
  git-ignored raw data); point `NEXT_PUBLIC_JP_ASSETS_URL` at wherever `dict/` is
  hosted. kuromoji's files always come from this origin (`/jp/kuromoji/`), since
  kuromoji cannot load from an absolute URL.
