import { noDb, send, sql } from './_lib/db.js'
import { ingest } from './_lib/ingest.js'
import { safeEqual } from './_lib/auth.js'

// Called by Vercel Cron (see vercel.json), which sends "Authorization: Bearer <CRON_SECRET>".
// This route skips the sign-in gate, so it refuses every call unless CRON_SECRET is set and matches.
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret) return send(res, 503, { error: 'CRON_SECRET is not configured' })
  if (!safeEqual(req.headers.authorization || '', 'Bearer ' + secret)) return send(res, 401, { error: 'Unauthorized' })
  if (!sql) return noDb(res)
  try { send(res, 200, await ingest()) }
  catch (error) { console.error(error); send(res, 500, { error: 'Ingest failed' }) }
}
