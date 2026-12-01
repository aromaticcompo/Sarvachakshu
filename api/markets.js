import { noDb, send, sql } from './_lib/db.js'

export default async function handler(req, res) {
  if (!sql) return noDb(res)
  try {
    const rows = await sql`SELECT symbol, name, exchange, sector, price::float8 AS price,
                                  change_pct::float8 AS change_pct, updated_at
                           FROM instruments ORDER BY symbol`
    send(res, 200, { instruments: rows }, 's-maxage=60, stale-while-revalidate=300')
  } catch (error) {
    console.error(error)
    send(res, 500, { error: 'Could not load market data' })
  }
}
