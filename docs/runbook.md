# Deploy and rollback runbook

> **Not rehearsed yet.** These steps come from the repository's configuration and the Vercel and
> Neon documentation. Try one rollback, correct what differs, and replace this note with the date.

Something broke just now? Go to [Roll back](#roll-back).

## What runs where

| Unit | Runs on | Deployed by | Health check |
| --- | --- | --- | --- |
| Web app and `api/` | Vercel project `ippo` | Each push to `main` | `https://ippo-blond.vercel.app/api/health` |
| Tutor (`backend/`) | Vercel project `ippo-tutor` | By hand | `<TUTOR_URL>/health` |
| Database | Neon Postgres | Migrations, in the web app's production build | Part of `/api/health` |

## Deploy

### Web app and API

1. Merge to `main` with the `ci` check green. Vercel builds `main` by itself and does not wait for
   the CI run on `main`.
2. The production build runs the new migrations first, then builds the app (`frontend/vercel.json`).
3. Check it: `curl -fsS https://ippo-blond.vercel.app/api/health` answers
   `{"status":"ok","database":"ok"}`. Then sign in and open a book and a review deck.

### Tutor

Deploy it after the web app and API, from an up-to-date `main`:

```bash
cd backend
vercel link --project ippo-tutor   # only the first time
vercel deploy --prod
curl -fsS "$TUTOR_URL/health"      # {"status":"ok"}
```

Then ask the tutor one question from the reader: `/health` does not check the Anthropic key or the
shared secret. `TUTOR_SECRET` must be the same in both projects.

### Environment variables

A variable changed in Vercel reaches only new deployments. Redeploy the project after changing it.

## Roll back

First find what changed: the web app, the tutor, an environment variable or a migration. If a
migration was part of the deployment, read [Migrations](#migrations) before rolling back.

### Web app and API

1. In the Vercel project `ippo`, open the production deployment and choose **Instant Rollback**, or
   run `vercel rollback <deployment-url>` in `frontend/`, linked to that project. On the Hobby plan
   only the previous production deployment is available.
2. Repeat the checks from [Deploy](#web-app-and-api).
3. Revert or fix the change on `main` through a pull request. **Vercel stops publishing `main`
   after a rollback**, so merging is not enough.
4. Promote the fixed deployment in Vercel, or run `vercel promote <deployment-url>`. This also turns
   automatic publishing back on.

A rollback brings back an old build with the environment variables it was built with. It does not
undo a variable changed in the settings, and it does not touch the database.

### Tutor

The same steps in the project `ippo-tutor`. Without Vercel access to the old deployment, check out
the last good commit and deploy `backend/` again.

If the tutor has to stop, remove `TUTOR_URL` from `ippo` and redeploy: `/api/tutor` then answers
503, and the rest of the app keeps working.

## Migrations

There are no down migrations, and rolling back the app never changes the schema. So the previous
version of the app must work with the new schema.

- **Add first, remove later.** A new column is nullable or has a default. Drop or rename only in a
  later deployment, once no version you might roll back to uses the old name.
- **Never revert a migration that has run.** Removing its file leaves the database as it is and
  makes the migration history disagree with it. Write a new migration that undoes the change.

| What happened | What to do |
| --- | --- |
| The migration failed | The build stops and the old version stays live. The pending migrations run in one transaction, so none is applied. Fix it and merge again |
| The migration ran and the build failed | The old version is live on the new schema. Check it, then fix the build |
| The app is broken, and the migration only added things | Roll back the app. Leave the schema |
| The old version does not work with the new schema | Do not roll back. Fix forward with a new migration |
| Data was lost or damaged | Restore the database, below |

### Restore the database

The last resort: **everything written after the chosen moment leaves the live database**, including
other learners' reviews. On Neon's Free plan you can only go back 6 hours, or less if more than
1 GB has changed.

1. Note the time just before the damage, in UTC.
2. In Neon, create a branch from that time and check that the data is there.
3. If only some rows are affected, copy them from that branch and stop here.
4. Otherwise restore the production branch to that time. Neon keeps the state from before the
   restore as a backup branch.
5. The restore also takes back the record of later migrations. The next production build runs them
   again, so correct a harmful migration before deploying.
6. Check `/api/health`, sign in and open a deck.

Before a risky migration, take a manual snapshot in Neon. The Free plan keeps one.

## Protect `main`

The required check is `ci`, the last job in `.github/workflows/ci.yml`. It passes when every other
job passed or was skipped by the path filter. Do not require the other jobs one by one.

In GitHub, **Settings → Rules → Rulesets → default**:

1. **Target branches:** keep only the default branch. Remove "All branches"; with it, the rules
   would also block creating and pushing to working branches.
2. Turn off **Restrict creations**. Keep **Restrict deletions**, **Block force pushes** and
   **Require a pull request before merging**, with 0 approvals.
3. Turn on **Require status checks to pass** and add `ci`, from GitHub Actions.
4. Set **Enforcement status** to **Active**.

To test it, open a pull request with a failing test: the merge button must be blocked. Then open one
that only changes a document: it must be allowed.
