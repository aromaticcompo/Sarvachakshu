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
