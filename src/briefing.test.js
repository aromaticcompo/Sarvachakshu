import { describe, expect, it } from 'vitest'
import { briefOptions, groupBrief, parseBriefView } from './briefing'

const topics = ['Security', 'Disaster', 'Infrastructure', 'Weather', 'Economy', 'Governance', 'Public services']
const at = hour => new Date(Date.UTC(2026, 11, 1, hour))
const r = [
  { id: 'a', topic: 'Security', severity: 2, reported: at(3) },
  { id: 'b', topic: 'Weather', severity: 2, reported: at(5) },
  { id: 'c', topic: 'Economy', severity: 1, reported: at(1) },
  { id: 'd', topic: 'Economy', severity: 0, reported: at(6) },
  { id: 'e', topic: 'Governance', severity: 0, reported: at(2) },
]

describe('groupBrief', () => {
  it('groups by alert level, High first', () => {
    expect(groupBrief(r, { by: 'alert', pick: 'all' }, topics).map(g => g.label)).toEqual(['High', 'Elevated', 'Routine'])
  })
  it('lists the newest report first inside an alert group', () => {
    expect(groupBrief(r, { by: 'alert', pick: 'all' }, topics)[0].items.map(x => x.id)).toEqual(['b', 'a'])
  })
  it('groups by sector in topics order and drops absent sectors', () => {
    expect(groupBrief(r, { by: 'sector', pick: 'all' }, topics).map(g => g.key)).toEqual(['Security', 'Weather', 'Economy', 'Governance'])
  })
  it('orders a sector group by severity before time', () => {
    const economy = groupBrief(r, { by: 'sector', pick: 'all' }, topics).find(g => g.key === 'Economy')
    expect(economy.items.map(x => x.id)).toEqual(['c', 'd'])
  })
  it('filters to one alert level', () => {
    const groups = groupBrief(r, { by: 'alert', pick: '1' }, topics)
    expect(groups.map(g => g.label)).toEqual(['Elevated'])
  })
  it('falls back to all when the picked sector has no reports', () => {
    expect(groupBrief(r, { by: 'sector', pick: 'Disaster' }, topics)).toEqual(groupBrief(r, { by: 'sector', pick: 'all' }, topics))
  })
  it('returns no groups for an empty day', () => {
    expect(groupBrief([], { by: 'alert', pick: 'all' }, topics)).toEqual([])
  })
})

describe('briefOptions', () => {
  it('offers Show all and only the sectors present', () => {
    expect(briefOptions(r, 'sector', topics).map(o => o.value)).toEqual(['all', 'Security', 'Weather', 'Economy', 'Governance'])
  })
  it('offers the three alert levels', () => {
    expect(briefOptions(r, 'alert', topics)).toEqual([
      { value: 'all', label: 'Show all' }, { value: '2', label: 'High' }, { value: '1', label: 'Elevated' }, { value: '0', label: 'Routine' },
    ])
  })
})

describe('briefOptions without High reports', () => {
  it('offers only the alert levels present that day', () => {
    const quiet = r.filter(x => x.severity !== 2)
    expect(briefOptions(quiet, 'alert', topics).map(o => o.value)).toEqual(['all', '1', '0'])
  })
})

describe('parseBriefView', () => {
  it('falls back on a malformed hash', () => {
    expect(parseBriefView(new URLSearchParams('by=foo&pick=<script>'))).toEqual({ by: 'alert', pick: 'all' })
  })
  it('keeps a valid sector view', () => {
    expect(parseBriefView(new URLSearchParams('by=sector&pick=Weather'))).toEqual({ by: 'sector', pick: 'Weather' })
  })
  it('rejects a sector name under the alert view', () => {
    expect(parseBriefView(new URLSearchParams('by=alert&pick=Weather'))).toEqual({ by: 'alert', pick: 'all' })
  })
})
