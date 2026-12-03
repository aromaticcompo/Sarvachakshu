import { useEffect, useRef, useState } from 'react'
import { Compass, MapPin, Minus, Plus, RotateCcw } from 'lucide-react'
import { cities, impact } from './data'
import { cssVar, onThemeChange } from './theme'

import boundary from './india-boundary.json'

// Survey of India's .prj defines WGS84 Lambert Conformal Conic in metres.
const radians = degrees => degrees * Math.PI / 180
const eccentricity = Math.sqrt(1 - (1 - 1 / 298.257223563) ** 2)
const parallel1 = radians(12.472944)
const parallel2 = radians(35.172806)
const meridian = radians(80)
const ellipsoidM = lat => Math.cos(lat) / Math.sqrt(1 - (eccentricity * Math.sin(lat)) ** 2)
const ellipsoidT = lat => {
  const eSin = eccentricity * Math.sin(lat)
  return Math.tan(Math.PI / 4 - lat / 2) / ((1 - eSin) / (1 + eSin)) ** (eccentricity / 2)
}
const cone = Math.log(ellipsoidM(parallel1) / ellipsoidM(parallel2)) /
  Math.log(ellipsoidT(parallel1) / ellipsoidT(parallel2))
const factor = ellipsoidM(parallel1) / (cone * ellipsoidT(parallel1) ** cone)
const radius = lat => 6378137 * factor * ellipsoidT(lat) ** cone
const originRadius = radius(radians(24))

function project([longitude, latitude]) {
  const distance = radius(radians(latitude))
  const angle = cone * (radians(longitude) - meridian)
  const easting = 4000000 + distance * Math.sin(angle)
  const northing = 4000000 + originRadius - distance * Math.cos(angle)
  return [
    boundary.width / 2 + (easting - boundary.centerX) * boundary.scale,
    boundary.height / 2 - (northing - boundary.centerY) * boundary.scale,
  ]
}

export default function IndiaMap({ records, open }) {
  const canvas = useRef(null)
  const [zoom, setZoom] = useState(1)
  const [selected, setSelected] = useState('')
  const groups = Object.groupBy(records, report => report.city)
  const selectedReports = groups[selected]

  useEffect(() => {
    function draw() {
      const context = canvas.current?.getContext('2d')
      if (!context) return
      context.setTransform(2, 0, 0, 2, 0, 0)
      context.clearRect(0, 0, boundary.width, boundary.height)
      const outline = new Path2D(boundary.path)
      context.fillStyle = cssVar('--panel')
      context.fill(outline, 'evenodd')
      context.strokeStyle = cssVar('--accent')
      context.lineWidth = 0.8
      context.stroke(outline)
    }
    draw()
    return onThemeChange(draw)
  }, [])

  return <section className="panel map-panel" aria-labelledby="map-heading">
    <header className="panel-heading">
      <div><h2 id="map-heading"><MapPin size={18} /> Sarvachakshu map</h2><p>{Object.keys(groups).length} locations in this view</p></div>
      <span className="small-pill">India</span>
    </header>
    <div className="map-scene">
      <div className="map-controls">
        <button aria-label="Zoom in" disabled={zoom >= 1.6} onClick={() => setZoom(value => Math.min(1.6, value + 0.2))}><Plus size={16} /></button>
        <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(value => Math.max(1, value - 0.2))}><Minus size={16} /></button>
        <button aria-label="Reset map" onClick={() => { setZoom(1); setSelected('') }}><RotateCcw size={14} /></button>
      </div>
      <div className="compass" aria-hidden="true"><Compass size={29} /><span>N</span></div>
      <div className="map-art" style={{ transform: 'scale(' + zoom + ')' }}>
        <canvas ref={canvas} width={boundary.width * 2} height={boundary.height * 2} aria-hidden="true" />
        <span className="water west" aria-hidden="true">Arabian Sea</span>
        <span className="water east" aria-hidden="true">Bay of Bengal</span>
        {Object.entries(groups).map(([city, cityReports]) => {
          const [x, y] = project(cities[city])
          const level = Math.max(...cityReports.map(item => item.severity))
          return <button className={'marker level-' + level} key={city} style={{ left: x / boundary.width * 100 + '%', top: y / boundary.height * 100 + '%' }}
            aria-label={city + ', ' + cityReports.length + (cityReports.length === 1 ? ' report, ' : ' reports, ') + impact[level] + ' impact'}
            aria-pressed={selected === city} onClick={() => setSelected(value => value === city ? '' : city)}>
            <span className="marker-dot" /><span className={'map-label ' + (['Delhi', 'Mumbai', 'Kolkata', 'Guwahati', 'Chennai'].includes(city) ? 'major' : '')}>{city}</span>
          </button>
        })}
      </div>
      {selectedReports && <div className="city-reports"><strong>{selected}</strong>
        {selectedReports.map(report => <button key={report.id} onClick={() => open(report.id)}>{report.title}</button>)}
      </div>}
      {!records.length && <p className="map-empty">No locations match your filters</p>}
    </div>
    <footer className="map-footer">
      <div className="legend">{impact.map((value, level) => <span key={value}><i className={'level-' + level} />{value}</span>)}</div>
      <small>Source: <a href={boundary.sourceUrl} target="_blank" rel="noreferrer">{boundary.source}</a> · {boundary.sourceScale} · City-level locations</small>
    </footer>
  </section>
}
