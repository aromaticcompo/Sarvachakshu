import { Activity, AlertTriangle, ArrowUpRight, CheckCircle2, Crosshair, MapPin, Newspaper, PlayCircle, Radar, Rss, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { byWindow, clock, dataSource, date, feed, feedMeta, impact, reports, topics } from './data'

const feedLabel = { live: 'LIVE OSINT · NEON POSTGRES', neon: 'NEON POSTGRES', bundled: 'BUNDLED SAMPLE' }
const kindIcon = { news: Rss, gnews: Newspaper, youtube: PlayCircle }

const levelName = ['LOW', 'ELEVATED', 'HIGH']
const isCorroborated = r => r.verification.startsWith('Corroborated')

export default function Home() {
  const [kind, setKind] = useState('all')
  const stream = feed.filter(item => kind === 'all' || item.kind === kind).slice(0, 25)
  const okSources = Object.values(feedMeta.sources).filter(v => typeof v === 'number').length
  const totalSources = Object.keys(feedMeta.sources).length
  const live = reports.filter(r => byWindow(r, 72))
  const high = live.filter(r => r.severity === 2).length
  const elevated = live.filter(r => r.severity === 1).length
  const corroborated = live.filter(isCorroborated).length
  const locations = new Set(live.map(r => r.city)).size
  const posture = high ? 2 : elevated > 3 ? 1 : 0
  const byTopic = topics.map(t => {
    const items = live.filter(r => r.topic === t)
    return { t, n: items.length, max: Math.max(0, ...items.map(r => r.severity)) }
  })
  const peak = Math.max(1, ...byTopic.map(x => x.n))
  const regions = Object.entries(live.reduce((acc, r) => ({ ...acc, [r.region]: (acc[r.region] || 0) + 1 + r.severity }), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 6)
  const regionPeak = Math.max(1, ...regions.map(r => r[1]))
  const priority = [...live].sort((a, b) => b.severity - a.severity || b.reported - a.reported).slice(0, 8)
  const kpis = [
    [Activity, 'Active reports', live.length, '72h window'],
    [ShieldAlert, 'High impact', high, elevated + ' elevated'],
    [CheckCircle2, 'Corroborated', Math.round(corroborated / Math.max(1, live.length) * 100) + '%', corroborated + ' of ' + live.length],
    [Crosshair, 'Locations', locations, 'cities with activity'],
  ]

  return <div className="ops">
    <section className="ops-head" aria-labelledby="ops-title">
      <div>
        <p className="ops-tag"><span className="pulse" /> OPERATIONAL PICTURE · INDIA</p>
        <h1 id="ops-title">Situation overview</h1>
        <p className="ops-sub">Aggregated open-source reporting across infrastructure, weather, economy, governance and public services. {dataSource === 'live' ? 'Live items are pulled from public news, Google News and YouTube feeds and auto-tagged by keyword; tags can be wrong. Sample reports are synthetic.' : 'Dataset is synthetic, for demonstration only.'}</p>
      </div>
      <div className={'posture level-' + posture}>
        <small>OVERALL POSTURE</small>
        <strong>{levelName[posture]}</strong>
        <span>As of {date.format(clock)} IST</span>
        <span className={'feed ' + dataSource}>FEED: {feedLabel[dataSource]}</span>
      </div>
    </section>

    <section className="ops-kpis" aria-label="Key indicators">
      {kpis.map(([Icon, label, value, note]) => <div className="ops-kpi" key={label}>
        <p><Icon size={14} /> {label}</p><strong>{value}</strong><small>{note}</small>
      </div>)}
    </section>

    <div className="ops-grid">
      <section className="ops-panel ops-priority" aria-labelledby="pq">
        <header><h2 id="pq"><AlertTriangle size={15} /> Priority queue</h2><a href="#explore">Open map view <ArrowUpRight size={13} /></a></header>
        <div className="table-scroll"><table>
          <thead><tr><th>ID</th><th>Level</th><th>Report</th><th>Location</th><th>Category</th><th>Status</th><th>Reported (IST)</th></tr></thead>
          <tbody>{priority.map(r => <tr key={r.id}>
            <td className="mono">{r.id}</td>
            <td><span className={'impact-label level-' + r.severity}><i />{impact[r.severity]}</span></td>
            <td><a href={'#home?event=' + r.id}>{r.title}</a></td>
            <td className="nowrap"><MapPin size={12} /> {r.city}</td>
            <td>{r.topic}</td>
            <td className={'mono ' + (isCorroborated(r) ? 'ok' : 'pending')}>{isCorroborated(r) ? 'CORROBORATED' : 'SINGLE SRC'}</td>
            <td className="mono nowrap">{date.format(r.reported)}</td>
          </tr>)}</tbody>
        </table></div>
      </section>

      {feed.length > 0 && <section className="ops-panel ops-priority" aria-labelledby="lf">
        <header><h2 id="lf"><span className="pulse" /> Live open-source feed</h2>
          <span>{okSources}/{totalSources} SOURCES OK · UPDATED {feedMeta.lastRun ? date.format(feedMeta.lastRun) : '—'}</span></header>
        <div className="feed-tabs" role="tablist">{[['all', 'All'], ['news', 'News outlets'], ['gnews', 'Google News'], ['youtube', 'YouTube']].map(([k, label]) =>
          <button key={k} role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{label}</button>)}</div>
        <ul className="feed-list">{stream.map(item => { const Icon = kindIcon[item.kind] || Rss; return <li key={item.id}>
          <span className={'impact-label level-' + item.severity}><i />{impact[item.severity]}</span>
          <div>
            <a href={item.link} target="_blank" rel="noopener noreferrer">{item.title}</a>
            <small><Icon size={12} /> {item.outlet} · {date.format(item.reported)}{item.city ? ' · ' + item.city : ''} · {item.topic}</small>
          </div>
          {item.thumbnail && <img src={item.thumbnail} alt="" loading="lazy" />}
        </li> })}</ul>
      </section>}

      <section className="ops-panel" aria-labelledby="cat">
        <header><h2 id="cat"><Radar size={15} /> Activity by category</h2><span>72H</span></header>
        <ul className="ops-bars">{byTopic.map(x => <li key={x.t}>
          <a href={'#explore?' + new URLSearchParams({ topic: x.t })}>{x.t}</a>
          <div className="bar"><i className={'level-' + x.max} style={{ width: (x.n / peak * 100) + '%' }} /></div>
          <b className="mono">{x.n}</b>
        </li>)}</ul>
      </section>

      <section className="ops-panel" aria-labelledby="reg">
        <header><h2 id="reg"><Crosshair size={15} /> Regional pressure index</h2><span>WEIGHTED</span></header>
        <ul className="ops-bars">{regions.map(([name, score]) => <li key={name}>
          <span>{name}</span>
          <div className="bar"><i style={{ width: (score / regionPeak * 100) + '%' }} /></div>
          <b className="mono">{score}</b>
        </li>)}</ul>
      </section>
    </div>
  </div>
}
