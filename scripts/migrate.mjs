// Creates the tables and loads the sample data into Neon (idempotent).
// Runs during the Vercel build when DATABASE_URL is set; skipped otherwise.
import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'
import { cities, instruments, reports } from '../src/data.js'

const url = process.env.DATABASE_URL
if (!url) {
  console.log('[migrate] DATABASE_URL not set; skipping database setup.')
  process.exit(0)
}
const sql = neon(url)
const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8')
for (const statement of schema.split(';').map(s => s.trim()).filter(Boolean)) await sql.query(statement)

for (const [name, [lon, lat, region]] of Object.entries(cities)) {
  await sql`INSERT INTO cities VALUES (${name}, ${lon}, ${lat}, ${region})
            ON CONFLICT (name) DO UPDATE SET longitude = EXCLUDED.longitude, latitude = EXCLUDED.latitude, region = EXCLUDED.region`
}
for (const r of reports) {
  await sql`INSERT INTO reports VALUES (${r.id}, ${r.city}, ${r.topic}, ${r.severity}, ${r.title}, ${r.summary},
                                       ${r.reported.toISOString()}, ${r.occurred?.toISOString() ?? null}, ${r.verification})
            ON CONFLICT (id) DO NOTHING`
}
for (const [symbol, name, exchange, sector, price, change] of instruments) {
  await sql`INSERT INTO instruments (symbol, name, exchange, sector, price, change_pct)
            VALUES (${symbol}, ${name}, ${exchange}, ${sector}, ${price}, ${change})
            ON CONFLICT (symbol) DO NOTHING`
}
const [{ count }] = await sql`SELECT count(*)::int AS count FROM reports`
console.log('[migrate] Neon ready:', count, 'reports')
