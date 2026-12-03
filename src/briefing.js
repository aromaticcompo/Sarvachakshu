import { impact, topics as allTopics } from './data'

const LEVELS = ['2', '1', '0']
const newestFirst = (a, b) => b.reported - a.reported

// Reads #briefings?by=…&pick=… and falls back to Alert level / Show all for anything unexpected.
export function parseBriefView(params, topics = allTopics) {
  const by = params.get('by') === 'sector' ? 'sector' : 'alert'
  const pick = params.get('pick')
  const valid = by === 'alert' ? LEVELS.includes(pick) : topics.includes(pick)
  return { by, pick: valid ? pick : 'all' }
}

export function briefOptions(reports, by, topics = allTopics) {
  const options = by === 'alert'
    ? LEVELS.filter(value => reports.some(report => report.severity === Number(value))).map(value => ({ value, label: impact[value] }))
    : topics.filter(topic => reports.some(report => report.topic === topic)).map(topic => ({ value: topic, label: topic }))
  return [{ value: 'all', label: 'Show all' }, ...options]
}

export function groupBrief(reports, { by, pick }, topics = allTopics) {
  const groups = by === 'alert'
    ? LEVELS.map(value => ({
      key: value, label: impact[value], level: Number(value),
      items: reports.filter(report => report.severity === Number(value)).sort(newestFirst),
    }))
    : topics.map(topic => ({
      key: topic, label: topic,
      items: reports.filter(report => report.topic === topic).sort((a, b) => b.severity - a.severity || newestFirst(a, b)),
    }))
  const present = groups.filter(group => group.items.length)
  const picked = present.filter(group => group.key === pick)
  return picked.length ? picked : present
}
