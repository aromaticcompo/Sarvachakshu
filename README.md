# Sarvachakshu (सर्वचक्षु)

*"Eyes on all" — from Sanskrit* sarva *(all) +* chakshu *(eye).*

An open-source situational monitoring (OSINT-style) dashboard for India: situation overview, priority queue, geospatial map with filters, intel briefs, markets and watchlist.

> All reports and market figures are **synthetic sample data** for demonstration.

## Run locally
```
npm install
npm run dev
```

## Deploy
Pushing to `main` builds the site and publishes it to GitHub Pages via `.github/workflows/deploy.yml`.

Map outline derived from the Survey of India boundary.

## Database (Neon Postgres)
The site is hosted on **Vercel** with serverless API routes that read and write **Neon Postgres**:

| Route | Purpose |
|---|---|
| `GET /api/reports` | Reports joined with city/region |
| `GET /api/markets` | Market instruments |
| `GET/PUT /api/preferences?client=<uuid>&key=<bookmarks\|pins\|rules\|analyst-history>` | Per-browser bookmarks, watchlist pins/rules and analyst history |

Schema: `db/schema.sql`. On every Vercel build, `scripts/migrate.mjs` creates the tables and loads the sample data (idempotent) when `DATABASE_URL` is set.

Setup: import this repo in Vercel, add `DATABASE_URL` (your Neon connection string, see `.env.example`) under Environment Variables, and deploy.

If the API is unreachable (e.g. the GitHub Pages copy), the site falls back to the bundled sample data and keeps preferences in the browser.

## Live open-source feed
`/api/feed` pulls public feeds listed in `api/_lib/sources.js` (Indian news outlet RSS, Google News India searches, YouTube channel feeds), deduplicates them, auto-tags city/state, category and impact by keyword (`api/_lib/tag.js`) and stores them in Neon (`feed_items`, kept 14 days). It refreshes when the last fetch is older than 15 minutes, plus a daily Vercel Cron call to `/api/ingest`. Located items appear on the map and in the priority queue; all items appear in the Overview's live feed. Keyword tags are automatic and can be wrong.

X/Twitter and Instagram are not included: they do not offer free access to other accounts' posts.

## Restricted access
Every page and API route is behind `middleware.js`. Visitors see `/gate.html` and must enter the **current 6-digit code from the owner's Google Authenticator** (TOTP, RFC 6238; each code accepted once). The owner signs in with `OWNER_PASSWORD` (Vercel environment variable) and links the authenticator by scanning a QR code on the **Access** page (key icon in the header).

- Guest sessions end after **15 minutes of inactivity**; the owner's after 24 hours.
- Sessions and the authenticator secret live in Neon (`auth_sessions`, `auth_settings`); the owner can end guest sessions at any time.
- 8 failed attempts from one IP within 15 minutes are blocked, and after 30 failed attempts of one kind (guest code or owner sign-in) from all addresses in 15 minutes, that kind of sign-in pauses until the window clears. Attempts are counted under a database lock, so parallel requests can't slip past the limit.
- **Owner sign-in:** use the password alone until an authenticator is linked. Once linked, enter the password and a 6-digit code from the same entry used for guest access. Each code can be used once across owner and guest sign-ins. Replacing the entry requires a fresh code from the current entry and a code from the new one.
- `/api/ingest` (the daily cron) requires `CRON_SECRET` to be set in Vercel; Vercel Cron sends it automatically. Without it the route refuses every call, and the feed still refreshes when someone visits.
