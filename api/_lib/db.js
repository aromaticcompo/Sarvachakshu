import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
export const sql = url ? neon(url) : null

export function send(res, status, body, cache) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  if (cache) res.setHeader('Cache-Control', cache)
  res.end(JSON.stringify(body))
}

export function noDb(res) {
  return send(res, 503, { error: 'DATABASE_URL is not configured' })
}
