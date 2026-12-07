import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { briefOptions, groupBrief, parseBriefView } from './briefing'
import { cascadeIn, fanIn, slideTo } from './motion'
import { ArrowUpRight, Bookmark, Check, ChevronRight, Database, FileText, KeyRound, Printer, Sparkles, Trash2, UserX } from 'lucide-react'
import { ReportRow, useStored } from './App'
import { byWindow, cities, clock, dataSource, date, hour, impact as impactLabel, instruments, matches, regions, reports, rupees, sources, topics } from './data'

function PageHeading({ title, description, children }) {
  return <div className="hero subpage-hero"><div><h1>{title}</h1><p>{description}</p></div>{children}</div>
}

export function Markets() {
  const [query, setQuery] = useState('')
  const [exchange, setExchange] = useState('')
  const [sector, setSector] = useState('')
  const [threshold, setThreshold] = useState(2)
  const [alertsOnly, setAlertsOnly] = useState(false)
  const [pinnedOnly, setPinnedOnly] = useState(false)
  const [pins, setPins] = useStored('pins')
  const alerts = instruments.filter(row => Math.abs(row[5]) >= threshold).length
  const sectors = [...new Set(instruments.map(row => row[3]))].sort()
  const found = instruments.filter(([symbol, name, market, industry, , change]) =>
    (symbol + ' ' + name + ' ' + symbol + (market === 'NSE' ? '.NS' : '.BO')).toLowerCase().includes(query.trim().toLowerCase())
    && (!exchange || exchange === market) && (!sector || sector === industry)
    && (!alertsOnly || Math.abs(change) >= threshold) && (!pinnedOnly || pins.includes(symbol)))
  return <>
    <PageHeading title="India markets" description="Explore an illustrative snapshot of Indian equities on NSE and BSE."><span className="small-pill">Sample quotes</span></PageHeading>
    <section className="panel content-panel">
      <div className="section-title"><h2>Equities monitor</h2><span>{alerts} across all instruments at or above ±{threshold}% · {pins.length} pinned</span></div>
      <div className="form-row market-filters">
        <label>Search<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Symbol or company" type="search" /></label>
        <label>Exchange<select value={exchange} onChange={e => setExchange(e.target.value)}><option value="">All exchanges</option><option>NSE</option><option>BSE</option></select></label>
        <label>Sector<select value={sector} onChange={e => setSector(e.target.value)}><option value="">All sectors</option>{sectors.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Alert threshold<select value={threshold} onChange={e => setThreshold(+e.target.value)}>{[1, 2, 3, 5].map(item => <option key={item} value={item}>±{item}%</option>)}</select></label>
        <button aria-pressed={alertsOnly} onClick={() => setAlertsOnly(value => !value)}>Alerts</button>
        <button aria-pressed={pinnedOnly} onClick={() => setPinnedOnly(value => !value)}>Pinned</button>
      </div>
      {found.length ? <div className="table-scroll"><table><thead><tr><th scope="col">Instrument</th><th scope="col">Exchange</th><th scope="col">Sector</th><th scope="col">Price</th><th scope="col">Move</th><th scope="col">Data</th><th scope="col">Pin</th></tr></thead><tbody>
        {found.map(([symbol, name, market, industry, price, change]) => <tr key={symbol}>
          <th scope="row">{symbol}<small>{name}</small></th><td>{market}</td><td>{industry}</td><td>{rupees.format(price)}</td>
          <td className={change < 0 ? 'negative' : 'positive'}>{change > 0 ? '+' : change < 0 ? '−' : ''}{Math.abs(change).toFixed(2)}%</td><td>Sample</td>
          <td><button className="icon-button" aria-label={(pins.includes(symbol) ? 'Unpin ' : 'Pin ') + symbol} aria-pressed={pins.includes(symbol)}
            onClick={() => setPins(values => values.includes(symbol) ? values.filter(value => value !== symbol) : [...values, symbol])}><Bookmark size={17} fill={pins.includes(symbol) ? 'currentColor' : 'none'} /></button></td>
        </tr>)}
      </tbody></table></div> : <div className="empty">{pinnedOnly && !pins.length ? 'You have no pinned instruments.' : pinnedOnly ? 'No pinned instruments match these filters.' : 'No instruments match these filters.'}</div>}
    </section>
  </>
}

const suggested = [
  'What changed across India in the last 72 hours?',
  'Show weather reports from the last 7 days',
  'What was reported in Delhi in the last 14 days?',
]
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const mentions = (question, values) => values.filter(value => new RegExp('\\b' + escapeRegex(value) + '\\b', 'i').test(question))

function analyze(question) {
  const range = question.match(/\b(\d+)\s*[- ]?\s*(hours?|hrs?|h|days?|d|weeks?|w)\b/i)
  const factor = range ? ({ h: 1, d: 24, w: 168 })[range[2][0].toLowerCase()] : 1
  const hours = range ? Number(range[1]) * factor : 72
  const period = range ? range[1] + (factor === 1 ? 'h' : factor === 24 ? 'd' : 'w') : '72h'
  if (hours < 1 || !Number.isFinite(hours) || hours > 8760) return { question, error: 'Use a window between 1 hour and 365 days.' }
  const places = mentions(question, [...new Set([...Object.keys(cities), ...regions])])
  const categories = mentions(question, topics)
  const phrase = question.match(/["“]([^"”]+)["”]/)?.[1] ?? ''
  const subset = reports.filter(report => (!places.length || places.some(place => [report.city, report.region].includes(place)))
    && (!categories.length || categories.includes(report.topic)) && matches(report, phrase))
  const useArchive = /\b(india|all|nationwide|national)\b/i.test(question)
  if (!places.length && !categories.length && !phrase && !useArchive) {
    return { question, error: 'Include India, a listed city or state, a category, or a keyword in quotation marks.' }
  }
  return { question, period, scope: [...places, ...categories, phrase].filter(Boolean).join(' · ') || 'India',
    current: subset.filter(report => byWindow(report, hours)),
    previous: subset.filter(report => byWindow(report, hours, hours)).length, defaultPeriod: !range,
  }
}

export function Analyst({ open }) {
  const [question, setQuestion] = useState('')
  const [answers, setAnswers] = useStored('analyst-history')
  const answer = answers[0]
  function ask(value) {
    setQuestion(value)
    const result = analyze(value.trim())
    // Persist stable IDs so timestamps are read from the current sample library.
    const stored = result.error ? result : { ...result, current: result.current.map(report => report.id) }
    setAnswers(list => [stored, ...list.filter(item => item.question !== stored.question)].slice(0, 12))
  }
  return <>
    <PageHeading title="Analyst" description="Ask a question about the India sample archive and inspect the matching evidence." />
    <section className="panel content-panel">
      <form onSubmit={event => { event.preventDefault(); if (question.trim()) ask(question) }}>
        <label>Your question<textarea value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask about a place, topic or reported-time window…" /></label>
        <button className="primary-button" disabled={!question.trim()}><Sparkles size={16} /> Ask Analyst</button>
      </form>
      <div className="suggestions">{suggested.map(item => <button key={item} onClick={() => ask(item)}>{item}<ChevronRight size={16} /></button>)}</div>
    </section>
    {answer && <section className="panel content-panel" aria-live="polite">
      <div className="eyebrow">Archive evidence</div><h2>{answer.question}</h2>
      {answer.error ? <p>{answer.error}</p> : <>
        <p><strong>{answer.current.length} matching {answer.current.length === 1 ? 'report' : 'reports'}</strong> in {answer.scope} over {answer.period}{answer.defaultPeriod ? ' (default)' : ''}. The preceding {answer.period} had {answer.previous}.</p>
        <p className="muted">Counts reflect the synthetic archive and the demo snapshot.</p>
        <div className="evidence">{answer.current.map(id => {
          const report = reports.find(item => item.id === id)
          return report && <button key={id} onClick={() => open(id)}><span>{id}</span> {report.title}<ArrowUpRight size={15} /></button>
        })}</div>
      </>}
      {answers.length > 1 && <details><summary>Previous questions</summary><div className="suggestions">
        {answers.slice(1).map(item => <button key={item.question} onClick={() => ask(item.question)}>{item.question}</button>)}
      </div></details>}
    </section>}
  </>
}

const shortTime = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
const shortDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })

function Segmented({ value, options, onChange, label }) {
  const box = useRef(null)
  const fill = useRef(null)
  const placed = useRef(false)
  const active = () => box.current?.querySelector('[aria-pressed="true"]')
  useLayoutEffect(() => {
    slideTo(fill.current, active(), !placed.current)
    placed.current = true
  }, [value])
  useEffect(() => {
    // Button widths change once the web fonts arrive; re-place the fill without animating.
    document.fonts?.ready.then(() => slideTo(fill.current, active(), true))
  }, [])
  return <div className="seg" role="group" aria-label={label} ref={box}>
    <span className="seg-fill" ref={fill} aria-hidden="true" />
    {options.map(([key, text]) => <button key={key} type="button" aria-pressed={value === key} onClick={() => value !== key && onChange(key)}>{text}</button>)}
  </div>
}

export function Briefings({ open, params, setParams }) {
  const [day, setDay] = useState(0)
  const archive = [0, 24, 48, 72, 96, 120].filter(offset => reports.some(report => byWindow(report, 24, offset)))
  const evidence = reports.filter(report => byWindow(report, 24, day))
  const cutoff = new Date(+clock - day * hour)
  const start = new Date(+cutoff - 24 * hour)
  const view = parseBriefView(params)
  const options = briefOptions(evidence, view.by, topics)
  const pick = options.some(option => option.value === view.pick) ? view.pick : 'all'
  const groups = groupBrief(evidence, { by: view.by, pick }, topics)
  const choose = values => setParams({ by: values.by, pick: values.pick === 'all' ? '' : values.pick })
  const panel = useRef(null)
  const optionRow = useRef(null)
  const shown = useRef(null)
  useLayoutEffect(() => {
    const previous = shown.current
    shown.current = view.by
    if (previous && previous !== view.by) fanIn(optionRow.current.querySelectorAll('button'))
    cascadeIn(panel.current.querySelectorAll('.brief-group h3, .brief-row, .empty'))
  }, [day, view.by, pick])
  return <>
    <PageHeading title="Briefings" description="Read daily summaries and follow each item back to the sample archive.">
      <button onClick={() => window.print()}><Printer size={16} /> Print briefing</button>
    </PageHeading>
    <div className="brief-layout">
      <section className="panel content-panel archive"><h2>Archive</h2>
        {archive.map(offset => <button key={offset} aria-pressed={offset === day} onClick={() => setDay(offset)}><FileText size={16} />{date.format(new Date(+clock - offset * hour)).split(',')[0]}<ChevronRight size={15} /></button>)}
      </section>
      <article className="briefing">
        <p className="eyebrow">{dataSource === 'live' ? 'Open-source briefing' : 'Synthetic briefing'} · {shortDay.format(start)} – {shortDay.format(cutoff)} IST</p>
        <h2>India daily briefing</h2>
        <p className="brief-lede">{evidence.length} reports across {new Set(evidence.map(report => report.region)).size} states and territories in this period.</p>
        <div className="brief-controls">
          <Segmented label="Group briefing by" value={view.by} options={[['sector', 'Sectors'], ['alert', 'Alert level']]}
            onChange={by => choose({ by, pick: 'all' })} />
          <div className="brief-options" ref={optionRow} role="group" aria-label={view.by === 'alert' ? 'Alert level' : 'Sector'}>
            <span>{view.by === 'alert' ? 'Show:' : 'Sector:'}</span>
            {options.map(option => <button key={option.value} type="button" aria-pressed={option.value === pick}
              onClick={() => choose({ by: view.by, pick: option.value })}>{option.label}</button>)}
          </div>
        </div>
        <div className="panel brief-panel" ref={panel}>
          {!groups.length && <p className="empty">No reports in this period.</p>}
          {groups.map(group => <section key={group.key} className="brief-group">
            <h3 className={group.level === undefined ? '' : 'level-' + group.level}>{group.label} <span>{group.items.length}</span></h3>
            {group.items.map(report => <div className="brief-row" key={report.id}>
              <time dateTime={report.reported.toISOString()}>{shortTime.format(report.reported)}</time>
              <div>
                <button className="headline" onClick={() => open(report.id)}>{report.title}</button>
                <p className="brief-quiet">{view.by === 'alert'
                  ? <>{report.topic} · {report.city}</>
                  : <><span className={'impact-label level-' + report.severity}><i />{impactLabel[report.severity]}</span> · {report.city}</>}
                  {report.outlet && <> · {report.outlet}</>}</p>
                {report.summary && <p className="brief-summary">{report.summary}</p>}
              </div>
            </div>)}
          </section>)}
        </div>
      </article>
    </div>
  </>
}

export function Watchlist({ open, toggle, bookmarkIds }) {
  const [rules, setRules] = useStored('rules')
  const [keyword, setKeyword] = useState('')
  const [region, setRegion] = useState('')
  const matching = reports.filter(report => rules.some(rule => (!rule.region || report.region === rule.region) && matches(report, rule.keyword)))
  const saved = reports.filter(report => bookmarkIds.includes(report.id))
  function add(event) {
    event.preventDefault()
    const text = keyword.trim()
    if ((!text && !region) || rules.some(rule => rule.keyword.toLowerCase() === text.toLowerCase() && rule.region === region)) return
    setRules(list => [...list, { id: crypto.randomUUID(), keyword: text, region }])
    setKeyword('')
    setRegion('')
  }
  return <>
    <PageHeading title="Watchlist" description="Follow a place or keyword and keep sample reports you want to revisit." />
    <section className="panel content-panel"><h2>Matching rules</h2>
      <p className="muted">Rules and bookmarks stay in this browser. Matches appear here.</p>
      <form className="form-row" onSubmit={add}>
        <label>Keyword<input value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="e.g. metro" maxLength={80} /></label>
        <label>State or union territory<select value={region} onChange={e => setRegion(e.target.value)}><option value="">Any area</option>{regions.map(item => <option key={item}>{item}</option>)}</select></label>
        <button className="primary-button" disabled={(!keyword.trim() && !region) || rules.some(rule => rule.keyword.toLowerCase() === keyword.trim().toLowerCase() && rule.region === region)}>Add rule</button>
      </form>
      {!rules.length && <p className="muted">You have no rules yet.</p>}
      {rules.map(rule => <div className="rule" key={rule.id}><span>{[rule.keyword, rule.region].filter(Boolean).join(' · ')}</span>
        <button className="icon-button" aria-label={'Remove rule ' + (rule.keyword || rule.region)} onClick={() => setRules(list => list.filter(item => item.id !== rule.id))}><Trash2 size={16} /></button></div>)}
    </section>
    <div className="watch-grid">
      {[[matching, 'Rule matches'], [saved, 'Saved reports']].map(([list, title]) => <section className="panel" key={title}>
        <div className="panel-heading"><h2>{title}</h2><span className="small-pill">{list.length}</span></div>
        {!list.length && <div className="empty">{title === 'Rule matches' ? 'No sample reports match your rules.' : 'Bookmark reports from Explore to see them here.'}</div>}
        {list.map(report => <ReportRow key={report.id} {...{ report, open, toggle }} saved={bookmarkIds.includes(report.id)} />)}
      </section>)}
    </div>
  </>
}

export function Sources() {
  return <>
    <PageHeading title="Sources" description="See where the demo data comes from and find official India reference portals." />
    <section className="panel content-panel"><div className="section-title"><h2><Database size={18} /> Sample library</h2><span className="small-pill">Bundled dataset</span></div>
      <p>The site uses {reports.length} synthetic India reports and {instruments.length} illustrative equity quotes. The snapshot is fixed at {date.format(clock)} IST. The map uses the official 1:16,000,000 national outline with approximate city markers.</p>
      <p className="muted">Live polling and automatic ingestion are disabled in this edition.</p>
    </section>
    <section className="panel content-panel"><h2>Official reference portals</h2><p className="muted">Visit these portals for current information. Sample records are written for this demo.</p>
      <div className="reference-list">{sources.map(([name, purpose, url]) => <a href={url} target="_blank" rel="noreferrer" key={name}>
        <div><strong>{name}</strong><small>{purpose}</small></div><ArrowUpRight size={17} />
      </a>)}</div>
    </section>
  </>
}

export function Modules() {
  const modules = [
    ['Explore', 'explore', 'Available', 'Map, report archive, search, filtering and CSV exports.'],
    ['Markets', 'markets', 'Sample quotes', 'Indian equities with pins and threshold filters.'],
    ['Analyst', 'analyst', 'Archive only', 'Deterministic answers with evidence from the sample library.'],
    ['Briefings', 'briefings', 'Available', 'Daily archive with evidence and print layout.'],
    ['Watchlist', 'watchlist', 'Browser only', 'Locally saved rules and bookmarks with in-app matches.'],
    ['Sources', 'sources', 'Bundled dataset', 'Provenance and official India reference portals.'],
  ]
  return <>
    <PageHeading title="Modules" description="Browse the capabilities available in the India edition." />
    <div className="module-grid">{modules.map(([title, id, status, copy]) => <a className="panel content-panel module" key={id} href={'#' + id}>
      <span className="small-pill"><Check size={14} />{status}</span><h2>{title} <ArrowUpRight size={17} /></h2><p>{copy}</p>
    </a>)}</div>
  </>
}

const AUTHENTICATORS = {
  guest: {
    title: 'Guest codes', prefix: 'totp', account: 'guest codes',
    linkedText: 'To let someone in, open Google Authenticator, read the Sarvachakshu guest code and give it to them. It refreshes every 30 seconds.',
    unlinkedText: 'Link your authenticator app once. Until then, nobody but you can get past the gate.',
    doneText: 'Authenticator linked. The gate now accepts codes from your app.',
  },
  owner: {
    title: 'Owner sign-in code', prefix: 'owner-totp', account: 'owner sign-in',
    linkedText: 'Owner sign-in needs your password and a code from this authenticator entry. Never give these codes to guests.',
    unlinkedText: 'Owner sign-in is password only. Link a separate authenticator entry so a leaked password is not enough.',
    doneText: 'Owner code linked. From now on, owner sign-in asks for your password and a code.',
  },
}

function AuthenticatorPanel({ kind, linked, post, onLinked }) {
  const a = AUTHENTICATORS[kind]
  const [setup, setSetup] = useState(null)
  const [qr, setQr] = useState('')
  const [confirm, setConfirm] = useState('')
  const [current, setCurrent] = useState('')
  const [msg, setMsg] = useState({ text: '', ok: false })
  const needsCurrent = kind === 'owner' && linked
  const start = async () => {
    setMsg({ text: '', ok: false }); setConfirm(''); setCurrent('')
    const result = await post(a.prefix + '-setup')
    if (!result.ok) return setMsg({ text: result.error || 'Could not start setup.', ok: false })
    setSetup(result)
    const QR = await import('qrcode')
    setQr(await QR.toDataURL(result.otpauth, { margin: 1, width: 220, color: { dark: '#0b1117', light: '#ffffff' } }))
  }
  const finish = async event => {
    event.preventDefault()
    const result = await post(a.prefix + '-confirm', { code: confirm, currentCode: current })
    if (!result.ok) return setMsg({ text: result.error, ok: false })
    setSetup(null); setQr(''); setMsg({ text: a.doneText, ok: true }); onLinked()
  }
  const digits = setter => e => setter(e.target.value.replace(/\D/g, '').slice(0, 6))
  return <section className="panel content-panel">
    <h2><KeyRound size={16} /> {a.title} <span className={'code-status ' + (linked ? 'active' : 'expired')}>{linked ? 'Linked' : 'Not set up'}</span></h2>
    {!setup && <>
      <p className="muted">{linked ? a.linkedText : a.unlinkedText}</p>
      <button className="primary-button" onClick={start}>{linked ? 'Re-link to a new phone' : 'Set up authenticator'}</button>
    </>}
    {setup && <form className="totp-setup" onSubmit={finish}>
      <ol>
        <li>Open <strong>Google Authenticator</strong>, tap <strong>+</strong>, then <strong>Scan a QR code</strong>.</li>
        <li>Scan this code:</li>
      </ol>
      {qr && <img src={qr} alt={'QR code to add the Sarvachakshu ' + a.account + ' entry to Google Authenticator'} width="220" height="220" />}
      <details><summary>Can’t scan? Enter the key manually</summary><code>{setup.secret.match(/.{1,4}/g).join(' ')}</code><small>Account: Sarvachakshu · {a.account} · Time-based</small></details>
      <ol start="3"><li>Type the 6-digit code the app now shows for the new entry:</li></ol>
      <div className="access-form">
        <input value={confirm} onChange={digits(setConfirm)} inputMode="numeric" placeholder="123456" aria-label="Code from the new entry" />
        {needsCurrent && <input value={current} onChange={digits(setCurrent)} inputMode="numeric" placeholder="Current code" aria-label="Code from your current owner entry" />}
        <button className="primary-button" type="submit" disabled={confirm.length !== 6 || (needsCurrent && current.length !== 6)}>Confirm</button>
      </div>
      {needsCurrent && <p className="muted">To replace a linked owner entry, also type a fresh code from the current one.</p>}
      <button type="button" className="link-button" onClick={() => { setSetup(null); setQr('') }}>Cancel</button>
      {linked && <p className="muted">Your current phone keeps working until you confirm the new one.</p>}
    </form>}
    {msg.text && <p className={'access-msg' + (msg.ok ? ' ok' : '')}>{msg.text}</p>}
  </section>
}

export function Access() {
  const [data, setData] = useState({ sessions: [], guestIdleMinutes: 15, authenticator: false, ownerAuthenticator: false })
  const load = () => fetch('/api/auth?action=sessions', { cache: 'no-store' }).then(r => r.json()).then(setData).catch(() => {})
  useEffect(() => { load(); const t = setInterval(load, 30_000); return () => clearInterval(t) }, [])
  const post = (action, payload = {}) => fetch('/api/auth?action=' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(async r => ({ ok: r.ok, ...(await r.json()) }))
  const revoke = async payload => { await post('revoke', payload); load() }
  return <>
    <PageHeading title="Access control" description={'Guests get in with the current 6-digit code from your Google Authenticator app. Each code works once; guest sessions end after ' + data.guestIdleMinutes + ' minutes of inactivity.'} />
    <div className="access-grid">
      <AuthenticatorPanel kind="guest" linked={data.authenticator} post={post} onLinked={load} />
      <AuthenticatorPanel kind="owner" linked={data.ownerAuthenticator} post={post} onLinked={load} />
      <section className="panel content-panel">
        <h2><UserX size={16} /> Active guest sessions <span className="count">{data.sessions.length}</span></h2>
        {!data.sessions.length && <p className="muted">No guests are signed in.</p>}
        <ul className="access-list">{data.sessions.map(s => <li key={s.id}>
          <div><strong>{s.label || 'Guest'}</strong><small>Since {date.format(new Date(s.created_at))} · last active {date.format(new Date(s.last_seen))}</small></div>
          <button onClick={() => revoke({ sessionPrefix: s.id })}>End session</button>
        </li>)}</ul>
        {data.sessions.length > 1 && <button className="danger" onClick={() => revoke({ all: true })}>End all guest sessions</button>}
      </section>
    </div>
  </>
}
