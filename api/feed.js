import { noDb, send, sql } from './_lib/db.js'
import { ingest } from './_lib/ingest.js'

const STALE_MINUTES = 15

export default async function handler(req, res) {
  if (!sql) return noDb(res)
  try {
    // Refresh lazily: the first visitor after 15 minutes triggers a new fetch of all sources.
    let fresh = false
    try {
      const [last] = await sql`SELECT ran_at FROM feed_runs ORDER BY ran_at DESC LIMIT 1`
      fresh = last && Date.now() - new Date(last.ran_at) < STALE_MINUTES * 60_000
    } catch { /* tables not created yet */ }
    if (!fresh) await ingest()
    const items = await sql`SELECT id, source, kind, outlet, title, link, summary, published_at, city, region, topic, severity, thumbnail
                            FROM feed_items ORDER BY published_at DESC LIMIT 300`
    const [run] = await sql`SELECT ran_at, report FROM feed_runs ORDER BY ran_at DESC LIMIT 1`
    send(res, 200, { items, lastRun: run?.ran_at, sources: run?.report }, 's-maxage=120, stale-while-revalidate=600')
  } catch (error) {
    console.error(error)
    send(res, 500, { error: 'Could not load feed' })
  }
}
