import { noDb, send, sql } from './_lib/db.js'

export default async function handler(req, res) {
  if (!sql) return noDb(res)
  try {
    const [reports, cities] = await Promise.all([
      sql`SELECT r.id, r.city, c.region, r.topic, r.severity, r.title, r.summary,
                 r.reported_at, r.occurred_at, r.verification
          FROM reports r JOIN cities c ON c.name = r.city
          ORDER BY r.reported_at DESC`,
      sql`SELECT name, longitude, latitude, region FROM cities ORDER BY name`,
    ])
    send(res, 200, { reports, cities }, 's-maxage=60, stale-while-revalidate=300')
  } catch (error) {
    console.error(error)
    send(res, 500, { error: 'Could not load reports' })
  }
}
