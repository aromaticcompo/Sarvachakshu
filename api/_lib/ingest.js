import { createHash } from 'node:crypto'
import { XMLParser } from 'fast-xml-parser'
import { sql } from './db.js'
import { blockedOutlets, sources } from './sources.js'

const blocked = new RegExp(blockedOutlets.map(o => o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i')
import { tag } from './tag.js'

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text' })
const text = v => (v == null ? '' : typeof v === 'object' ? (v['#text'] ?? '') : String(v))
const clean = s => text(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/\s+/g, ' ').trim()
const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v])

function parse(xml, source) {
  const doc = parser.parse(xml)
  if (doc.rss) {
    return arr(doc.rss.channel?.item).map(i => ({
      title: clean(i.title), link: text(i.link).trim(), summary: clean(i.description).slice(0, 400),
      published: i.pubDate || i['dc:date'], outlet: source.kind === 'gnews' ? clean(i.source) : source.name,
      thumbnail: i['media:content']?.['@url'] || i.enclosure?.['@url'] || null,
    }))
  }
  if (doc.feed) {
    return arr(doc.feed.entry).map(e => ({
      title: clean(e.title), link: arr(e.link).find(l => !l['@rel'] || l['@rel'] === 'alternate')?.['@href'] || '',
      summary: clean(e['media:group']?.['media:description'] || e.summary).slice(0, 400),
      published: e.published || e.updated, outlet: source.name.replace('YouTube · ', ''),
      thumbnail: e['media:group']?.['media:thumbnail']?.['@url'] || null,
    }))
  }
  return []
}

async function fetchSource(source) {
  const res = await fetch(source.url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SarvachakshuBot/1.0; +https://sarvachakshu.vercel.app)' },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return parse(await res.text(), source)
}

export async function ingest() {
  await sql`CREATE TABLE IF NOT EXISTS feed_items (
    id text PRIMARY KEY, source text NOT NULL, kind text NOT NULL, outlet text, title text NOT NULL,
    link text NOT NULL, summary text, published_at timestamptz NOT NULL, city text, region text,
    topic text NOT NULL, severity smallint NOT NULL, thumbnail text, fetched_at timestamptz NOT NULL DEFAULT now())`
  await sql`CREATE INDEX IF NOT EXISTS feed_items_published_idx ON feed_items (published_at DESC)`
  await sql`CREATE TABLE IF NOT EXISTS feed_runs (ran_at timestamptz PRIMARY KEY DEFAULT now(), report jsonb)`

  const results = await Promise.allSettled(sources.map(fetchSource))
  const report = {}
  const rows = []
  const seenTitles = new Set()
  results.forEach((r, i) => {
    const s = sources[i]
    if (r.status === 'rejected') { report[s.name] = 'error: ' + (r.reason?.message || r.reason); return }
    report[s.name] = r.value.length
    for (const item of r.value.slice(0, 40)) {
      if (!item.title || !item.link) continue
      if (blockedOutlets.length && (blocked.test(item.outlet || '') || blocked.test(item.title))) continue
      const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').slice(0, 90)
      if (seenTitles.has(key)) continue
      seenTitles.add(key)
      const when = new Date(item.published)
      const t = tag(item.title + ' ' + item.summary)
      rows.push({
        id: createHash('sha1').update(item.link).digest('hex').slice(0, 16), source: s.name, kind: s.kind,
        outlet: item.outlet || s.name, title: item.title.slice(0, 300), link: item.link, summary: item.summary,
        published_at: isNaN(when) ? new Date().toISOString() : when.toISOString(), thumbnail: item.thumbnail, ...t,
      })
    }
  })
  if (rows.length) {
    await sql`INSERT INTO feed_items (id, source, kind, outlet, title, link, summary, published_at, city, region, topic, severity, thumbnail)
      SELECT id, source, kind, outlet, title, link, summary, published_at, city, region, topic, severity, thumbnail
      FROM json_populate_recordset(null::feed_items, ${JSON.stringify(rows)}::json)
      ON CONFLICT (id) DO NOTHING`
  }
  await sql`DELETE FROM feed_items WHERE published_at < now() - interval '14 days'`
  // Re-tag stored items so tagging fixes apply to older stories too.
  const stored = await sql`SELECT id, title, summary FROM feed_items`
  const retag = stored.map(r => ({ id: r.id, ...tag(r.title + ' ' + (r.summary || '')) }))
  if (retag.length) await sql`UPDATE feed_items f SET city = t.city, region = t.region, topic = t.topic, severity = t.severity
    FROM json_populate_recordset(null::feed_items, ${JSON.stringify(retag)}::json) t WHERE f.id = t.id`
  for (const outlet of blockedOutlets) {
    const like = '%' + outlet + '%'
    await sql`DELETE FROM feed_items WHERE outlet ILIKE ${like} OR title ILIKE ${like}`
  }
  await sql`INSERT INTO feed_runs (report) VALUES (${JSON.stringify(report)}::jsonb)`
  await sql`DELETE FROM feed_runs WHERE ran_at < now() - interval '2 days'`
  return { inserted: rows.length, report }
}
