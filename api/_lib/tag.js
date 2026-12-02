import { cities } from '../../src/data.js'

const stateCity = Object.fromEntries(Object.entries(cities).map(([city, [, , region]]) => [region, city]))
const aliases = { Bangalore: 'Bengaluru', Bombay: 'Mumbai', Calcutta: 'Kolkata', Madras: 'Chennai', Gurugram: 'Delhi', Gurgaon: 'Delhi', Noida: 'Delhi', 'New Delhi': 'Delhi', Vizag: 'Visakhapatnam', Trivandrum: 'Thiruvananthapuram', Cochin: 'Kochi', Kashmir: 'Srinagar', Ladakh: 'Leh', Mangalore: 'Mangaluru', Goa: 'Panaji', Andaman: 'Port Blair' }
const places = [
  ...Object.keys(cities).map(c => [c, c]),
  ...Object.entries(aliases),
  ...Object.entries(stateCity),
].sort((a, b) => b[0].length - a[0].length)

const topicRules = [
  ['Security', /\b(blast|explosion|terror|militant|encounter|attack|gunfire|shooting|ied|naxal|maoist|infiltrat|ceasefire|loc\b|border|army|drone|cyber ?attack|data breach|hack|ransomware|riot|clash|curfew|stabb|murder|kidnap)/i],
  ['Disaster', /\b(flood|cyclone|earthquake|tremor|landslide|cloudburst|tsunami|wildfire|forest fire|fire breaks|collapse|derail|stampede|accident|crash|capsize|evacuat|ndrf|sdrf|rescue)/i],
  ['Weather', /\b(rain|monsoon|imd|heatwave|heat wave|cold wave|fog|snow|storm|thunder|temperature|weather|aqi|air quality|smog)/i],
  ['Infrastructure', /\b(power outage|blackout|grid|metro|railway|train|highway|bridge|airport|flight|port|internet shutdown|telecom|water supply|pipeline)/i],
  ['Economy', /\b(sensex|nifty|rbi|inflation|gdp|market|stocks?|rupee|budget|tax|gst|trade|exports?|imports?|investment)/i],
  ['Governance', /\b(minister|parliament|lok sabha|rajya sabha|assembly|cabinet|election|court|supreme court|high court|policy|bill|government|cm\b|pm\b)/i],
  ['Public services', /\b(hospital|health|school|exam|ration|pension|scheme|vaccin|water|electricity bill)/i],
]
const high = /\b(kill(?:s|ed)?|dead|deaths?|blast|explosion|terror|earthquake|cyclone|landslide|cloudburst|stampede|derail|curfew|shutdown|evacuat|red alert|massive|fatal|collapse|ransomware)\b/i
const elevated = /\b(injur|alert|orange alert|warning|protest|strike|bandh|clash|outage|disrupt|flood|heavy rain|fire|arrest|breach|tension|suspend)/i

export function tag(raw) {
  // Neutralise figurative uses that would trip disaster/security keywords.
  const text = raw.replace(/landslide (victory|win|mandate|majority)/gi, 'big $1').replace(/\b(price|poll|ipl|box office|cricket) (war|attack|clash)/gi, '$1 contest')
  let city = null
  for (const [name, target] of places) {
    if (new RegExp('\\b' + name.replace(/ /g, '\\s+') + '\\b', 'i').test(text)) { city = target; break }
  }
  const topic = (topicRules.find(([, re]) => re.test(text)) || ['Governance'])[0]
  const severity = high.test(text) ? 2 : elevated.test(text) ? 1 : 0
  return { city, region: city ? cities[city][2] : null, topic, severity }
}
