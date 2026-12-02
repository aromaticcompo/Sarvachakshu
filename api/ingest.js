import { noDb, send, sql } from './_lib/db.js'
import { ingest } from './_lib/ingest.js'

// Called by Vercel Cron (see vercel.json) or manually.
export default async function handler(req, res) {
  if (!sql) return noDb(res)
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.authorization !== 'Bearer ' + secret) return send(res, 401, { error: 'Unauthorized' })
  try { send(res, 200, await ingest()) }
  catch (error) { console.error(error); send(res, 500, { error: 'Ingest failed' }) }
}
