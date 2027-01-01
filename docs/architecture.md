# Architecture

Three units in one repo, with three different lifecycles. This document describes what runs
today; anything planned is marked as planned.

## Current state

Only one path is live end to end: **frontend → `POST /tutor` → Anthropic**. Everything else is
either a stub that returns `not implemented`, or a UI rendering typed fixtures.

| Unit | Runs today | Not there yet |
| --- | --- | --- |
| `frontend/` | Reader, Tutor, Discover UI. Tutor is live over SSE when `NEXT_PUBLIC_TUTOR_API` is set; otherwise canned answers with a visible label | Any other endpoint to talk to |
| `backend/` | `POST /tutor` (SSE), `GET /health` | `/classify`, `/mining`, `/progress` |
| `ml/` | Tokenizer, weak-label ETL, spot-check labelling + scorer | The BERT fine-tune, the dataset sweep that picks final thresholds |

## Why three units

- **`ml/`** has a research lifecycle: fetch → tokenize → weak-label → decide thresholds → evaluate.
  It is CPU-only and offline; nothing in the request path imports it.
- **`backend/`** has a serving lifecycle: it holds the request logic and, eventually, consumes the
  estimator produced by `ml/`. Today it consumes nothing from `ml/` — `/classify` is a stub.
- **`frontend/`** is the user-facing app. Its features are self-contained and its boundaries are
  enforced by `dependency-cruiser` (`npm run check`), not by convention.

## Request flow

```
Next.js frontend
      │  HTTP + SSE (only path wired today)
      ▼
FastAPI backend
   /tutor      live      → Anthropic Claude API, prompt-pinned to the learner's JLPT level
   /classify   stub      → planned: weak-label estimator (OOV-gated, N5–N1, may abstain)
   /mining     stub      → planned: 1T-sentence selection ranked by corpus frequency
   /progress   stub      → planned: reading stats from SQLite
```

`/tutor` is **not** retrieval-augmented. The learner's level and known-word count are injected
into the system prompt (`app/services/tutor.py:88`). That is a prompt constraint, not a vector
search, and the distinction is worth stating plainly because the difference is visible in the
answers: the model can still use vocabulary above the stated level, it is just asked not to.

## Data stores

Both are wired in configuration and read by nothing.

- **SQLite** — `DATABASE_URL` is a setting; `app/db/__init__.py` is empty. Planned home for the
  learner model (known-set), reading history and progress.
- **ChromaDB** — `CHROMA_PATH` is a setting; there is no retrieval code and `chromadb` is not a
  dependency yet. Planned home for `multilingual-e5` sentence embeddings.

## Dependencies

`backend/pyproject.toml` declares only what `backend/app/` imports: `fastapi`, `uvicorn`,
`pydantic`, `pydantic-settings` and `anthropic`. Roadmap libraries (`chromadb`, `sqlalchemy`, a
tokenizer, a model runtime) get added in the same change as the code that imports them.

## Deployment

Production runs on two Vercel projects and one Neon Postgres database:

| Unit | Where | How it ships |
| --- | --- | --- |
| `frontend/` with `api/` | Vercel project `ippo`, one domain, the API under `/api` | Each push to `main` |
| `backend/` (the tutor) | Vercel project `ippo-tutor` | By hand; it is not connected to Git |
| Postgres | Neon | Migrations run in the web app's production build |

`extension/` and `ml/` are not deployed. CI runs one job per unit and a final `ci` job that reports
the overall result (`.github/workflows/ci.yml`).

[The runbook](runbook.md) has the steps to deploy, check and roll back. The Vercel settings are in
[`frontend/README.md`](../frontend/README.md#deploying-to-vercel).

## Planned: accounts, cards and sync (MVP)

Approved in `docs/superpowers/specs/2026-11-28-mvp-architecture-design.md`; **none of it is built
yet**. In short:

- A new public backend, `api/` (Hono + Better Auth with Google login + Drizzle on Postgres,
  running on Bun), owns users, decks, cards, reviews and sync.
- `backend/` becomes an internal service (tutor, and later the classifier and learner model)
  reachable only from `api/`.
- The web app uses a session cookie; the extension gets a bearer token handed over by the web app.
- The SRS runs FSRS on the server; every review is appended to `review_log`.
- It was planned for one VPS; it runs on Vercel and Neon instead (see [Deployment](#deployment)).

