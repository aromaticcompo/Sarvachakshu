import { noDb, send, sql } from './_lib/db.js'

const keys = new Set(['bookmarks', 'pins', 'rules', 'analyst-history'])
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  let raw = ''
  for await (const chunk of req) raw += chunk
  return raw ? JSON.parse(raw) : {}
}

export default async function handler(req, res) {
  if (!sql) return noDb(res)
  const url = new URL(req.url, 'http://local')
  const client = url.searchParams.get('client') || ''
  const key = url.searchParams.get('key') || ''
  if (!uuid.test(client) || !keys.has(key)) return send(res, 400, { error: 'Invalid client or key' })
  try {
    if (req.method === 'GET') {
      const rows = await sql`SELECT value FROM preferences WHERE client_id = ${client} AND key = ${key}`
      return send(res, 200, { value: rows[0]?.value ?? null })
    }
    if (req.method === 'PUT') {
      const { value } = await readBody(req)
      if (!Array.isArray(value)) return send(res, 400, { error: 'Value must be an array' })
      const json = JSON.stringify(value)
      if (json.length > 20000) return send(res, 413, { error: 'Value too large' })
      await sql`INSERT INTO preferences (client_id, key, value) VALUES (${client}, ${key}, ${json}::jsonb)
                ON CONFLICT (client_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`
      return send(res, 200, { ok: true })
    }
    res.setHeader('Allow', 'GET, PUT')
    send(res, 405, { error: 'Method not allowed' })
  } catch (error) {
    console.error(error)
    send(res, 500, { error: 'Could not save preferences' })
  }
}
