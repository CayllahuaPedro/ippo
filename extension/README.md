# Ippo for Chrome

A Chrome extension for learning Japanese from real content:

- **Web pages** — annotates Japanese text with **furigana** and **pitch-accent colouring**,
  and shows dictionary definitions on click.
- **YouTube** — **dual subtitles**: Japanese on top, your language underneath, always on,
  no switching tracks.
- **Netflix** — the same dual subtitles, with the subtitles Netflix has for the title.

Everything runs locally. No backend, no account — the dictionary (~44 MB of JMdict + Kanjium
pitch data) is imported into IndexedDB on first run and never leaves the browser. The only
network traffic for subtitles is YouTube's and Netflix's own subtitle files.

Planned: sign-in and one-click mining into the built-in SRS, through the public `api/`
(`docs/superpowers/specs/2026-11-28-mvp-architecture-design.md`). Looking words up stays local.

![A Japanese Wikipedia article before and after clicking "Anotar página": words gain furigana and pitch-accent colours, then clicking 時代 opens the dictionary popup with its Heiban accent and English definitions](assets/demo.gif)
<!-- TODO: dual-subs.gif — a YouTube video playing with Japanese + English lines -->

## Why

Commercial tools charge a monthly subscription for pitch-accent colouring, and the free
alternatives (Yomitan, 10ten) only show accent data inside a hover popup — never inline on
the text you are actually reading. This does it inline, on the page, offline.

## Pitch-accent colouring

Each word is coloured by its accent pattern, derived from the accent position `N` and the
mora count `M` of its reading:

| Pattern   | Rule          | Colour              |
|-----------|---------------|---------------------|
| Heiban    | `N = 0`       | blue `#053fb3` (dark `#6f9bff`)   |
| Atamadaka | `N = 1`       | brown-red `#87371d` (dark `#ff8a66`) |
| Nakadaka  | `1 < N < M`   | ochre `#9f8504` (dark `#e0c040`)  |
| Odaka     | `N = M`       | teal `#0c9780` (dark `#3fd0b0`)   |
| Unknown   | no data       | inherits page colour |

Each colour has a light and a dark value (following the system scheme) and meets 3:1 against white or the dark indigo ground; they stay distinguishable under protan, deutan and tritan simulation.

Mora segmentation collapses youon (きゃ, しゅ, …) into a single mora, which is what makes
`M` — and therefore the pattern — correct.

## Dual subtitles on YouTube

Open any `youtube.com/watch` video that has Japanese captions and two lines appear over the
player, synced to the video:

| Line | Source, in order of preference |
|------|--------------------------------|
| Japanese | Human-made track → YouTube auto-captions (ASR) |
| Translation | Human-made track in your language → YouTube auto-translate from the Japanese track |

- Translation language is set in the extension popup (default **English**), and the toggle
  turns the feature off. Changes apply to the open video without reloading.
- Native captions are hidden while the overlay is up and come back otherwise.
- Videos without Japanese, live streams, Shorts and embeds are left untouched.
- The overlay scales with the player (theater, fullscreen), moves up when the controls show,
  and hides during ads.
- Words on the Japanese line are pitch-coloured and clickable: a click opens the dictionary
  popup. An optional setting pauses the video while the popup is open.

## Dual subtitles on Netflix

Play any title that has Japanese subtitles and the same two lines appear over the player. The
second line needs the title to have subtitles in your language: Netflix has no auto-translate.
Mined cards keep the show, the episode and the second.

Netflix has no public API, so this leans on its internals, which change without notice. All of
that is in [`adapter.ts`](src/surfaces/netflix/adapter.ts); when Netflix breaks, start there:

- **The manifest** lists every subtitle track. It travels encrypted, so a MAIN-world script reads
  it as the page passes it through `JSON.parse`, and adds WebVTT to the formats the page asks for
  in `JSON.stringify`. Without that, Japanese can come as pictures.
- **Addresses** come only for a few tracks. For the others the script switches Netflix's player to
  the track for a moment, takes the address from the response, and switches it back.
- **Page changes** have no event, so a 500 ms timer checks which title and which `<video>` are up.

## Architecture

A pure-TypeScript language engine with no DOM dependencies, plus thin surfaces that plug it
into each context. The engine is where the value is, and it is testable in isolation.

```
SURFACES (content scripts)
  web text  ·  YouTube dual subs  ·  Netflix dual subs
       │
LANGUAGE ENGINE (pure TS)
  tokenize → lookup → pitch → mora → furigana → render
       │
DATA (IndexedDB, imported once)
  kuromoji IPADIC  ·  JMdict EN  ·  Kanjium pitch
```

| Path | Role |
|------|------|
| [src/core/](src/core/) | Tokenizer, dictionary lookup, pitch classification, mora segmentation, furigana, rendering |
| [src/surfaces/](src/surfaces/) | Web-text surface: walks visible text nodes, annotates, reverts |
| [src/surfaces/youtube/](src/surfaces/youtube/) | Track selection, json3 parsing, the cross-world bridge, and the session state machine (navigation, retries, settings) |
| [src/surfaces/netflix/](src/surfaces/netflix/) | The adapter with everything Netflix-specific, track selection, and the session |
| [src/surfaces/subtitleStage.ts](src/surfaces/subtitleStage.ts) | What the video sites share: overlay, word lookup, mining |
| [src/ui/DictPopup/](src/ui/DictPopup/) | Definition popup, rendered in Shadow DOM so page CSS cannot reach it |
| [src/ui/SubtitleOverlay/](src/ui/SubtitleOverlay/) | Dual-line overlay in Shadow DOM, synced to `video.currentTime` (shared by YouTube and Netflix) |
| [entrypoints/](entrypoints/) | MV3 background service worker, content scripts (web text, YouTube MAIN + isolated), extension popup |

**One runtime dependency** (`kuromoji`). Everything else is dev-only.

## Engineering notes

Things that were not obvious and cost real time:

**kuromoji needs a `path` shim in the browser bundle.** kuromoji calls `require('path')` to
locate its dictionary files. Vite externalises that to an empty stub for browser targets, so
tokenizing died with `path.join is not a function`. Fixed by aliasing `path` to a minimal
[shim](src/shims/path.ts) implementing only `join` — covered by [its own test](tests/pathShim.test.ts).

**`wxt` is pinned to exactly `0.20.18`.** From `0.20.19` it pulls Vite 8 internally, which
breaks WxtVitest — Vitest 2 requires Vite 5. Revisit when moving to wxt 1.x.

**Annotation is reverted, not re-rendered.** Each injected token carries its source text in a
`data-mjp-*` attribute, so restoring the page is an exact inverse rather than a reload.

**YouTube subtitles need the player's own request.** The `timedtext` endpoint can answer
`200` with an empty body unless the request carries the player's Proof-of-Origin token, and
the player's first request often goes out before that token exists. So a MAIN-world script
hooks `fetch`/XHR at `document_start`, captures the player's (relative) request URL as a
template, and re-asks the player for captions when the first Japanese track comes back empty.
The isolated content script talks to it over a namespaced `postMessage` bridge.

**IPADIC splits compounds, so the engine merges them back.** IPADIC tokenizes 食肉目 as
食肉 + 目 and reads each part in isolation, giving しょくにくめ instead of しょくにくもく. After
tokenization, adjacent nouns, prefixes and suffixes are tried against the JMdict forms index,
longest match first, up to 4 tokens. The merged token takes its reading from JMdict, and the
popup shows the compound on top with its parts under **Partes**.

**Forcing captions on leaks into every tab.** Switching the player to Japanese writes
`yt-player-caption-*` keys to `localStorage`, which all YouTube tabs share — other videos
started auto-translating to Japanese. The MAIN-world agent snapshots those keys before
forcing captions and writes them back right after, on restore and on `pagehide`, so the
user's caption preference is never left changed.

**Headless Chrome gets empty captions.** YouTube serves empty subtitle bodies to headless
browsers — even to its own player — so live verification stubbed only `/api/timedtext` and
kept the real player, navigation and caption state.

## Setup

```bash
bun install          # from the repo root: one workspace for frontend/ and extension/
```

The dictionary data is not committed: both `data/raw/` and `public/dict/` are gitignored, so a
fresh clone has neither. Download the raw sources into `extension/data/raw/`:

- `jmdict-eng.json` — [jmdict-simplified](https://github.com/scriptin/jmdict-simplified)
  release `3.6.2+20260629154100`, the release recorded in `data/dict-manifest.json`. A newer
  release also works, as long as it removes no entry id the manifest knows (see below).
- `accents.txt` — the pitch-accent dataset from
  [Kanjium](https://github.com/mifunetoshiro/kanjium) (`data/source_files/raw/accents.txt`).
- `jmnedict-all.json` — the proper-name dictionary (JMnedict) from the same jmdict-simplified
  project, release `3.6.2+20261215195728`.

```bash
cd extension
mkdir -p data/raw && cd data/raw
gh release download '3.6.2+20260629154100' -R scriptin/jmdict-simplified \
  -p 'jmdict-eng-3.6.2+20260629154100.json.zip'
unzip jmdict-eng-3.6.2+20260629154100.json.zip
mv jmdict-eng-3.6.2.json jmdict-eng.json && rm jmdict-eng-3.6.2+20260629154100.json.zip
curl -fL -o accents.txt \
  https://raw.githubusercontent.com/mifunetoshiro/kanjium/master/data/source_files/raw/accents.txt
gh release download '3.6.2+20261215195728' -R scriptin/jmdict-simplified \
  -p 'jmnedict-all-3.6.2+20261215195728.json.zip'
unzip jmnedict-all-3.6.2+20261215195728.json.zip
mv jmnedict-all-3.6.2.json jmnedict-all.json && rm jmnedict-all-3.6.2+20261215195728.json.zip
cd ../..
```

Then build the packaged assets and the extension, in this order:

```bash
bun run build:dict   # → public/dict/{jmdict.min.json,pitch.json,pos-tags.json}
bun run build:names  # → public/dict/names.min.json
bun run build:dev    # → .output/chrome-mv3-dev, against localhost
bun run build        # → .output/chrome-mv3, against production
```

With the release above, `build:dict` reports 217,674 JMdict entries and 241,786 pitch keys.
It also checks every entry id against the committed `data/dict-manifest.json` and refuses to
build if an id disappeared; rerun with `--allow-removed-ids` only after deciding what happens to
cards that point at the removed ids.

`build:names` reports 743,704 names. Names are imported into IndexedDB in the background the
first time a page needs them, after JMdict, so word lookups never wait on them. Until they are in,
or without `names.min.json`, names the tokenizer splits (斧乃木 → 斧 + 乃木) stay split.

Skipping `build:dict` still produces a build, but it ships without a dictionary: **Anotar página**
fails with "No se pudo cargar el diccionario" and words in subtitles can't be looked up.

Load the build you need as an unpacked extension at `chrome://extensions`. The two have different
ids, so both fit in the same Chrome profile:

| Build | Command | Load | Talks to | Id |
|---|---|---|---|---|
| **Ippo for Chrome (dev)** | `bun run build:dev` | `.output/chrome-mv3-dev` | `localhost:3000`, API on `localhost:3001` | `gefjiofhffojfdnlieagklmjaembaolh` |
| **Ippo for Chrome** | `bun run build` | `.output/chrome-mv3` | `ippo-blond.vercel.app` | `ibeglecogkkpkmmgjmaoomcmajkoedgd` |

With both loaded, both annotate YouTube at once; turn one off at `chrome://extensions` while
you use the other.

- **Web text:** open the extension popup on a Japanese page and hit **Anotar página**
  (annotate page); **Quitar anotaciones** (remove annotations) puts it back.
- **YouTube:** open a video with Japanese captions — the dual subtitles start on their own.
  Pick the translation language under **Idioma de traducción** in the popup.
- **Account:** sign in on the web app the build talks to. The web app hands the
  session to the extension, and the popup footer shows **Conectado como …**; signing out on the
  web signs the extension out too. **Iniciar sesión** in the popup opens the sign-in page.

### Extension ids

Each build's manifest carries its own public `key`, so its id is the same on every machine. The
web app hands the session to one id (`NEXT_PUBLIC_EXTENSION_ID`) and the API trusts one extension
origin (`EXTENSION_ORIGIN`), so each environment names its own variant:

- **Local:** `frontend/.env.local` and `api/.env` use the dev id. Their `.env.example` files have it.
- **Production:** keeps the production id.

If you had a localhost build under the production id, change those two variables to the dev id,
restart both servers, and sign in again. The Chrome Web Store assigns its own key on upload; when
publishing, set production's two variables to the store id.

`src/core/variant.ts` holds each variant's name, id, web origin and API. `WXT_WEB_ORIGIN` (the only
page allowed to message the extension) and `WXT_API_URL` override them at build time. Put an
override in `.env.development` or `.env.production`: a plain `.env` applies to both builds.

## Tests

```bash
bun run typecheck  # tsc --noEmit, also run in CI
bun run test  # 448 unit tests across 43 files — vitest, fake-indexeddb, happy-dom
bun run e2e   # smoke test in a real Chrome instance with the extension loaded
```

The E2E harness drives an actual browser via `puppeteer-core` rather than mocking the
extension APIs, because the failures worth catching here (service-worker lifecycle, bundle
resolution, `web_accessible_resources`) only appear in a real MV3 runtime.

## Status

- Phase 1 — web text — complete and in daily use.
- Phase 2 — flat dual subtitles on YouTube — complete.
- Phase 3 — dual subtitles on Netflix — built and tested against a replica of the player.

Planned:

- Batched annotation — currently one message per text node, which is slow on large pages.
- Service-worker keepalive and progress reporting during the initial 44 MB import.
- Furigana in the subtitles and word frequency in the popup.
- Custom dictionaries in the Yomitan format.
- Mining from the popup into the built-in SRS (replaces the earlier Anki-export plan).

## Licence

AGPL-3.0, like the rest of the repo — see [LICENSE](../LICENSE). JMdict and Kanjium carry their
own licences.
