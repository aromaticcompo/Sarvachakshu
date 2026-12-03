import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowDownToLine, ArrowUpRight, Bell, Bookmark, ChartNoAxesCombined,
  Clock3, CloudRain, Landmark, ShieldAlert, TriangleAlert,
  KeyRound, LogOut, MapPin, Radio, Eye, Search, SlidersHorizontal, TrainFront, X,
} from 'lucide-react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from './theme'
import Home from './Home'
import ThemedRadar from './components/ThemedRadar'
import { Access, Analyst, Briefings, Markets, Modules, Sources, Watchlist } from './Pages'
import { logout, sessionRole, useIdleTimeout } from './session'
import { byWindow, clock, dataSource, date, impact, matches, regions, reports, topics } from './data'

const IndiaMap = lazy(() => import('./IndiaMap'))
const routes = [
  ['Overview', 'home'], ['Map', 'explore'], ['Intel briefs', 'briefings'],
  ['Markets', 'markets'], ['Sources', 'sources'], ['Analyst', 'analyst'],
  ['Watchlist', 'watchlist'], ['Modules', 'modules'], ['Access', 'access'],
]
const icons = [ShieldAlert, TriangleAlert, TrainFront, CloudRain, ChartNoAxesCombined, Landmark, Bell]
const windows = [[6, '6h'], [24, '24h'], [72, '72h'], [168, '7d'], [336, '14d'], [720, '30d']]
const routeState = (hash = location.hash) => {
  const [page, query] = hash.slice(1).split('?')
  return { page: page === 'dashboard' ? 'explore' : page || 'home', params: new URLSearchParams(query) }
}

const clientId = (() => {
  try {
    let id = localStorage.getItem('sarvachakshu-client')
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('sarvachakshu-client', id) }
    return id
  } catch { return crypto.randomUUID() }
})()

export function useStored(key) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sarvachakshu-india-' + key)) ?? [] }
    catch { return [] }
  })
  const loaded = useRef(false)
  const endpoint = './api/preferences?client=' + clientId + '&key=' + encodeURIComponent(key)
  useEffect(() => {
    // Pull the copy saved in Neon; keep the local copy if the API is unavailable.
    fetch(endpoint).then(res => res.ok ? res.json() : null)
      .then(data => { if (Array.isArray(data?.value)) setValue(data.value) })
      .catch(() => {})
      .finally(() => { loaded.current = true })
  }, [endpoint])
  useEffect(() => {
    try { localStorage.setItem('sarvachakshu-india-' + key, JSON.stringify(value)) }
    catch { /* Preferences remain available for this session. */ }
    if (!loaded.current) return
    const timer = setTimeout(() => fetch(endpoint, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }),
    }).catch(() => {}), 400)
    return () => clearTimeout(timer)
  }, [key, value, endpoint])
  return [value, setValue]
}

function Filters({ filters, set, clear }) {
  return <div className="filter-content">
    <div className="filter-top"><strong><SlidersHorizontal size={16} /> Filters</strong><button className="plain" onClick={clear}>Reset</button></div>
    <fieldset><legend>Reported in</legend><div className="window-grid">
      {windows.map(([hours, label]) => <button key={hours} aria-pressed={filters.hours === hours} onClick={() => set('hours', hours)}>{label}</button>)}
    </div></fieldset>
    <label>State or union territory<select value={filters.region} onChange={event => set('region', event.target.value)}>
      <option value="">All states &amp; territories</option>{regions.map(region => <option key={region}>{region}</option>)}
    </select></label>
    <fieldset><legend>Category</legend>
      {topics.map((topic, index) => {
        const Icon = icons[index] || Bell
        return <label className="check" key={topic}>
          <input type="checkbox" checked={filters.topics.includes(topic)} onChange={event => set('topics', event.target.checked
            ? [...filters.topics, topic] : filters.topics.filter(item => item !== topic))} /><Icon size={15} />{topic}
        </label>
      })}
    </fieldset>
    <label>Minimum impact<select value={filters.impact} onChange={event => set('impact', Number(event.target.value))}>
      <option value={0}>Any impact</option><option value={1}>Elevated or higher</option><option value={2}>High only</option>
    </select></label>
    <label className="check verified"><input type="checkbox" checked={filters.verified} onChange={event => set('verified', event.target.checked)} /> Corroborated only</label>
  </div>
}

function Modal({ label, children, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const element = ref.current
    const opener = document.activeElement
    element.showModal()
    return () => { element.close(); if (opener?.isConnected) opener.focus() }
  }, [])
  function wrapFocus(event) {
    if (event.key !== 'Tab') return
    const controls = Array.from(ref.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled)'))
    const first = controls[0]
    const last = controls.at(-1)
    const boundary = event.shiftKey ? first : last
    if (document.activeElement !== boundary) return
    event.preventDefault()
    const target = event.shiftKey ? last : first
    target.focus()
  }
  return <dialog ref={ref} aria-label={label} onKeyDown={wrapFocus} onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="dialog-content"><button className="icon-button dialog-close" aria-label="Close dialog" onClick={onClose} autoFocus><X size={20} /></button>{children}</div>
  </dialog>
}

function exportCSV(records, hours) {
  const header = ['event_id', 'title', 'category', 'city', 'state_or_territory', 'country', 'impact', 'verification', 'reported_at', 'occurred_at', 'location_precision', 'summary', 'source', 'dataset', 'filter_window']
  const values = records.map(report => [
    report.id, report.title, report.topic, report.city, report.region, 'India', impact[report.severity], report.verification,
    report.reported.toISOString(), report.occurred?.toISOString() ?? '', 'city', report.summary, 'Sarvachakshu sample library',
    'demo (synthetic)', windows.find(window => window[0] === hours)[1],
  ])
  const csv = [header.join(','), ...values.map(row => row.map(value => '"' + value.replaceAll('"', '""') + '"').join(','))].join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'sarvachakshu-india.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ReportRow({ report, open, toggle, saved }) {
  const Icon = icons[topics.indexOf(report.topic)] || Bell
  return <article className="report-row">
    <span className={'topic-icon topic-' + topics.indexOf(report.topic)} aria-hidden="true"><Icon size={18} /></span>
    <div className="report-copy">
      <div className="report-kicker"><span>{report.topic}</span><i />{report.city}</div>
      <button className="headline" onClick={() => open(report.id)}>{report.title}</button>
      <div className="report-meta"><span className={'impact-label level-' + report.severity}><i />{impact[report.severity]}</span><span>{date.format(report.reported)} IST</span></div>
    </div>
    {toggle && <button className={'icon-button bookmark ' + (saved ? 'marked' : '')}
      aria-label={(saved ? 'Remove bookmark for ' : 'Bookmark ') + report.title} aria-pressed={saved}
      onClick={() => toggle(report.id)}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /></button>}
  </article>
}

const defaults = { hours: 72, region: '', topics: [], impact: 0, verified: false }

export default function App() {
  useIdleTimeout()
  const isOwner = sessionRole() === 'owner'
  const [route, setRoute] = useState(() => routeState())
  const [filters, setFilters] = useState(() => {
    const topic = route.params.get('topic')
    return topics.includes(topic) ? { ...defaults, topics: [topic] } : defaults
  })
  const [savedOnly, setSavedOnly] = useState(false)
  const [sort, setSort] = useState('reported')
  const [bookmarkIds, setBookmarkIds] = useStored('bookmarks')
  const [theme, toggleTheme] = useTheme()
  const [globalSearch, setGlobalSearch] = useState(() => route.params.get('q') || '')
  const [mobileFilters, setMobileFilters] = useState(false)
  const [mobileView, setMobileView] = useState(() => route.params.has('q') || route.params.has('topic') ? 'feed' : 'map')
  const [showAll, setShowAll] = useState(false)
  const query = route.params.get('q') || ''
  const detailId = route.params.get('event')
  const detail = reports.find(report => report.id === detailId)
  const page = routes.some(([, id]) => id === route.page) && (route.page !== 'access' || isOwner) ? route.page : 'home'

  useEffect(() => {
    function change(event) {
      const next = routeState()
      const previous = routeState(new URL(event.oldURL).hash)
      const topic = next.params.get('topic')
      setRoute(next)
      setGlobalSearch(next.params.get('q') || '')
      if (next.page === 'explore' && (previous.page !== 'explore' || previous.params.get('topic') !== topic)) {
        setFilters(topics.includes(topic) ? { ...defaults, topics: [topic] } : defaults)
        setSavedOnly(false)
        setShowAll(false)
        setMobileView(topic || next.params.has('q') ? 'feed' : 'map')
      }
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])

  useEffect(() => { window.scrollTo(0, 0) }, [page])

  const setParams = values => {
    const params = new URLSearchParams(route.params)
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    const next = '#' + page + (params.size ? '?' + params.toString() : '')
    history.replaceState(null, '', next)
    setRoute({ page, params })
  }
  const update = (key, value) => setParams({ [key]: value })
  const toggle = id => setBookmarkIds(values => values.includes(id) ? values.filter(value => value !== id) : [...values, id])
  const open = id => update('event', id)
  const set = (key, value) => {
    setFilters(current => ({ ...current, [key]: value }))
    if (key === 'topics' && route.params.has('topic')) update('topic', '')
  }
  const clear = () => {
    setFilters(defaults)
    setSavedOnly(false)
    const params = new URLSearchParams(route.params)
    params.delete('q')
    params.delete('topic')
    history.replaceState(null, '', '#' + page + (params.size ? '?' + params : ''))
    setRoute({ page, params })
    setGlobalSearch('')
    setShowAll(false)
  }
  const records = reports.filter(report => byWindow(report, filters.hours) && matches(report, query)
    && (!filters.region || report.region === filters.region)
    && (!filters.topics.length || filters.topics.includes(report.topic))
    && report.severity >= filters.impact
    && (!filters.verified || report.verification.startsWith('Corroborated'))
    && (!savedOnly || bookmarkIds.includes(report.id)))
    .sort((a, b) => (+(b[sort] ?? 0) - +(a[sort] ?? 0)) || (+b.reported - +a.reported))
  const rowProps = { open, toggle, bookmarkIds }

  function changeMobileView(event) {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 'map' : event.key === 'End' ? 'feed' : mobileView === 'map' ? 'feed' : 'map'
    setMobileView(next)
    document.getElementById('tab-' + next).focus()
  }

  return <div className="website">
    <ThemedRadar placement="site" />
    <a className="skip" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content').focus() }}>Skip to content</a>
    <header className="website-header">
      <div className="website-header-inner">
        <a className="website-brand" href="#home" aria-label="Sarvachakshu India home"><span><Eye size={22} /></span><strong>Sarvachakshu <small>सर्वचक्षु · open-source monitoring, India</small></strong></a>
        <nav className="website-nav" aria-label="Primary">
          {routes.slice(0, 5).map(([label, id]) => <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>{label}</a>)}
        </nav>
        <form className="global-search" onSubmit={event => {
          event.preventDefault()
          const value = globalSearch.trim()
          setGlobalSearch(value)
          setMobileView('feed')
          setShowAll(false)
          if (page === 'explore') update('q', value)
          else location.hash = 'explore' + (value ? '?' + new URLSearchParams({ q: value }) : '')
        }}><Search size={16} /><input aria-label="Search India reports" type="search" placeholder="Search India reports…" value={globalSearch} onChange={event => setGlobalSearch(event.target.value)} /></form>
        <a className="top-icon icon-button" href="#watchlist" aria-label="Open watchlist"><Bookmark size={17} /></a>
        <button className="top-icon icon-button" onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
        {isOwner && <a className="top-icon icon-button" href="#access" aria-label="Manage access codes" title="Access codes"><KeyRound size={17} /></a>}
        {sessionRole() && <button className="top-icon icon-button" onClick={() => logout()} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>}
      </div>
    </header>
    <main id="main-content" className={page === 'home' ? 'home-main' : 'website-page'} tabIndex={-1}>
        {page === 'home' && <Home />}
        {page === 'explore' && <>
          <div className="hero">
            <div><h1>Geospatial view</h1><p>Filter incident reporting by region, category, impact and time window.</p></div>
            <div className="snapshot"><Clock3 size={16} /><div><small>{dataSource === 'live' ? 'Live, last loaded' : 'Demo snapshot'}</small><strong>{date.format(clock)} IST</strong></div></div>
          </div>
          <div className="mobile-toolbar">
            <div role="tablist" aria-label="Explore view" onKeyDown={changeMobileView}>
              {['map', 'feed'].map(view => <button key={view} id={'tab-' + view} role="tab" aria-controls={'view-' + view}
                aria-selected={mobileView === view} tabIndex={mobileView === view ? 0 : -1} onClick={() => setMobileView(view)}>{view === 'map' ? 'Map' : 'Feed'}</button>)}
            </div>
            <button onClick={() => setMobileFilters(true)}><SlidersHorizontal size={16} /> Filters</button>
          </div>
          <div className="workspace">
            <section className="panel desktop-filters" aria-label="Report filters"><Filters {...{ filters, set, clear }} /></section>
            <div className={'view ' + (mobileView === 'map' ? 'visible-view' : '')} id="view-map" role="tabpanel" aria-label="Map">
              <Suspense fallback={<p className="panel map-loading" role="status">Loading India map…</p>}>
                <IndiaMap records={records} open={open} />
              </Suspense>
            </div>
            <section className={'panel feed view ' + (mobileView === 'feed' ? 'visible-view' : '')} id="view-feed" role="tabpanel" aria-label="Feed">
              <header className="panel-heading"><div><h2><Radio size={18} /> Reports</h2><p aria-live="polite">{records.length} {records.length === 1 ? 'report' : 'reports'}{query ? ' matching “' + query + '”' : ' in this view'}</p></div>
                <button className="icon-button export" aria-label="Export filtered reports as CSV" title="Export CSV" onClick={() => exportCSV(records, filters.hours)}><ArrowDownToLine size={17} /></button>
              </header>
              <div className="feed-tools">
                <select value={sort} aria-label="Sort reports" onChange={event => setSort(event.target.value)}><option value="reported">Latest reports</option><option value="occurred">Latest events</option></select>
                <button aria-pressed={savedOnly} onClick={() => { setSavedOnly(value => !value); setShowAll(false) }}><Bookmark size={15} /> Saved</button>
              </div>
              {!records.length && <div className="empty"><p>No reports match this view.</p><button onClick={clear}>Clear filters</button></div>}
              {records.slice(0, showAll ? records.length : 5).map(report => <ReportRow key={report.id} {...{ report, open, toggle }} saved={bookmarkIds.includes(report.id)} />)}
              {records.length > 5 && <button className="more" onClick={() => setShowAll(value => !value)}>{showAll ? 'Show fewer reports' : 'View all ' + records.length + ' reports'} <ArrowUpRight size={15} /></button>}
            </section>
          </div>
        </>}
        {page === 'markets' && <Markets />}
        {page === 'analyst' && <Analyst open={open} />}
        {page === 'briefings' && <Briefings open={open} params={route.params} setParams={setParams} />}
        {page === 'watchlist' && <Watchlist {...rowProps} />}
        {page === 'sources' && <Sources />}
        {page === 'modules' && <Modules />}
        {page === 'access' && isOwner && <Access />}
    </main>
    <footer className="website-footer">
      <div><a href="#home" className="footer-brand">Sarvachakshu India</a><p>Open-source situational monitoring · India · synthetic dataset</p></div>
      <nav aria-label="Site information">{routes.slice(4).filter(([, id]) => id !== 'access' || isOwner).map(([label, id]) => <a key={id} href={'#' + id}>{label}</a>)}</nav>
    </footer>
    {mobileFilters && <Modal label="Report filters" onClose={() => setMobileFilters(false)}><Filters {...{ filters, set, clear }} /><button className="primary-button" onClick={() => setMobileFilters(false)}>Done</button></Modal>}
    {detail && <Modal label="Event details" onClose={() => update('event', '')}>
      <div className="eyebrow">{detail.link ? 'Live report' : 'Sample report'} · <span className="mono">{detail.id}</span></div>
      <h2 className="detail-title">{detail.title}</h2>
      <p className="detail-place"><MapPin size={16} /> {detail.city === detail.region ? detail.city : detail.city + ', ' + detail.region} · India</p>
      <p>{detail.summary}</p>
      <dl className="detail-grid">
        <div><dt>Reported</dt><dd>{date.format(detail.reported)} IST</dd></div>
        <div><dt>Occurred</dt><dd>{detail.occurred ? date.format(detail.occurred) + ' IST' : 'Time not stated'}</dd></div>
        <div><dt>Impact</dt><dd>{impact[detail.severity]}</dd></div>
        <div><dt>Verification</dt><dd>{detail.verification}</dd></div>
        <div><dt>Location precision</dt><dd>{detail.link ? 'Auto-tagged from text' : 'City level'}</dd></div>
        <div><dt>Source</dt><dd>{detail.outlet || 'Sarvachakshu sample library'}</dd></div>
      </dl>
      {detail.link ? <a className="plain" href={detail.link} target="_blank" rel="noopener noreferrer">Open original source <ArrowUpRight size={14} /></a>
        : <a className="plain" href="#sources">Dataset and methodology <ArrowUpRight size={14} /></a>}
    </Modal>}
  </div>
}
