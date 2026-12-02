export let clock = new Date('2026-12-01T12:00:00+05:30')
export const hour = 3_600_000
export const date = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata', hour12: false,
})
export const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const topics = ['Security', 'Disaster', 'Infrastructure', 'Weather', 'Economy', 'Governance', 'Public services']
export const impact = ['Routine', 'Elevated', 'High']

export const cities = {
  Delhi: [77.21, 28.61, 'Delhi'],
  Mumbai: [72.88, 19.08, 'Maharashtra'],
  Chennai: [80.27, 13.08, 'Tamil Nadu'],
  Bengaluru: [77.59, 12.97, 'Karnataka'],
  Kolkata: [88.36, 22.57, 'West Bengal'],
  Guwahati: [91.74, 26.14, 'Assam'],
  Ahmedabad: [72.57, 23.02, 'Gujarat'],
  Hyderabad: [78.49, 17.39, 'Telangana'],
  Bhubaneswar: [85.82, 20.30, 'Odisha'],
  Kochi: [76.27, 9.93, 'Kerala'],
  Jaipur: [75.79, 26.91, 'Rajasthan'],
  Lucknow: [80.95, 26.85, 'Uttar Pradesh'],
  Srinagar: [74.80, 34.08, 'Jammu and Kashmir'],
  Patna: [85.14, 25.60, 'Bihar'],
  Bhopal: [77.41, 23.26, 'Madhya Pradesh'],
  Pune: [73.86, 18.52, 'Maharashtra'],
  Chandigarh: [76.78, 30.73, 'Chandigarh'],
  Aizawl: [92.72, 23.73, 'Mizoram'],
  Visakhapatnam: [83.22, 17.69, 'Andhra Pradesh'],
  Thiruvananthapuram: [76.94, 8.52, 'Kerala'],
  Surat: [72.83, 21.17, 'Gujarat'],
  Nagpur: [79.09, 21.15, 'Maharashtra'],
  Indore: [75.86, 22.72, 'Madhya Pradesh'],
  Ranchi: [85.31, 23.34, 'Jharkhand'],
  Raipur: [81.63, 21.25, 'Chhattisgarh'],
  Dehradun: [78.03, 30.32, 'Uttarakhand'],
  Shimla: [77.17, 31.10, 'Himachal Pradesh'],
  Imphal: [93.94, 24.82, 'Manipur'],
  Shillong: [91.89, 25.58, 'Meghalaya'],
  Agartala: [91.28, 23.83, 'Tripura'],
  Kohima: [94.11, 25.67, 'Nagaland'],
  Itanagar: [93.62, 27.08, 'Arunachal Pradesh'],
  Gangtok: [88.61, 27.33, 'Sikkim'],
  Panaji: [73.83, 15.49, 'Goa'],
  Jammu: [74.86, 32.73, 'Jammu and Kashmir'],
  Leh: [77.58, 34.15, 'Ladakh'],
  Amritsar: [74.87, 31.63, 'Punjab'],
  Varanasi: [82.97, 25.32, 'Uttar Pradesh'],
  Coimbatore: [76.96, 11.02, 'Tamil Nadu'],
  Mangaluru: [74.86, 12.91, 'Karnataka'],
  'Port Blair': [92.73, 11.62, 'Andaman and Nicobar Islands'],
}

export const regions = Object.keys(cities).map(city => cities[city][2])
  .filter((region, index, list) => list.indexOf(region) === index).sort()

export let reports = [
  ['Chennai', 1, 2.5, 2, 'Coastal rain brings waterlogging to low-lying Chennai streets', 'A sample weather bulletin describes slow traffic near drainage works and the opening of municipal help desks in affected wards.'],
  ['Delhi', 0, 4, 1, 'Delhi Metro adds early services for a maintenance weekend', 'A demo service notice describes extra departures on the busiest interchange corridors while overnight work is completed.'],
  ['Mumbai', 2, 7, 0, 'Mumbai freight operators trial staggered gate appointments', 'The sample pilot staggers arrivals at city freight yards to reduce daytime queues and improve turnaround times.'],
  ['Bengaluru', 4, 11, 1, 'Bengaluru expands walk-in water service desks', 'The demo report describes temporary counters where residents can check maintenance schedules and log supply issues.'],
  ['Guwahati', 1, 15, 1, 'Guwahati monitors rising water at urban gauges', 'A sample municipal update describes gauge observations and inspection of drainage channels after sustained rain.'],
  ['Ahmedabad', 3, 19, 0, 'Ahmedabad opens consultation on neighbourhood plans', 'The sample consultation invites residents to comment on proposed pedestrian links and public space upgrades.'],
  ['Kolkata', 0, 23, 1, 'Kolkata stations review accessibility before lift works', 'A sample transport notice lists alternative step-free entrances while station lifts receive maintenance.'],
  ['Hyderabad', 2, 29, 0, 'Hyderabad manufacturers test a shared logistics hub', 'The demo report outlines a short trial to consolidate loads from smaller manufacturing units.'],
  ['Bhubaneswar', 4, 34, 0, 'Bhubaneswar extends hours at ward service counters', 'A sample civic notice describes longer opening times for document requests and general enquiries.'],
  ['Kochi', 0, 40, 1, 'Kochi updates ferry timetables during terminal works', 'The sample operator notice describes a temporary boarding point and changes to evening departures.'],
  ['Jaipur', 3, 46, 0, 'Jaipur invites public feedback on bus stop upgrades', 'In this sample consultation, residents can comment on shelters, street lighting and access routes.'],
  ['Lucknow', 4, 51, 0, 'Lucknow adds neighbourhood help desks for utility bills', 'The sample notice describes assistance with billing queries at community centres across the city.'],
  ['Srinagar', 1, 57, 1, 'Srinagar schedules road inspections after hill snowfall', 'The sample weather bulletin describes early morning inspections and slower traffic on approach roads.'],
  ['Patna', 0, 63, 0, 'Patna publishes updated cycleway works timetable', 'A sample update lists daytime lane changes and work phases along the proposed cycle corridor.'],
  ['Bhopal', 3, 69, 0, 'Bhopal publishes draft lakefront access plan', 'The sample plan sets out suggested walking routes and maintenance priorities around public lakes.'],
  ['Aizawl', 4, 71, 0, 'Aizawl opens a temporary document service centre', 'A sample notice describes local document collection during routine office maintenance.'],
  ['Pune', 2, 77, 0, 'Pune’s industrial estates pilot pooled deliveries', 'In the sample pilot, firms consolidate small shipments into fewer deliveries during peak periods.'],
  ['Chandigarh', 3, 91, 1, 'Chandigarh reviews junction changes with residents', 'A sample city forum discusses crossing times, bus bays and safer turning layouts.'],
  ['Kochi', 1, 118, 0, 'Kochi logs stronger winds along the harbour', 'A sample weather update describes conditions measured near the coast.'],
  ['Mumbai', 4, 136, 1, 'Mumbai tests new municipal appointment slots', 'The demo notice describes expanded booking windows at selected local offices.'],
  ['Delhi', 3, 163, 0, 'Delhi publishes a draft market-day street plan', 'The sample plan proposes walking access and loading hours for neighbourhood markets.'],
  ['Chennai', 0, 195, 0, 'Chennai checks drainage near transit interchanges', 'The demo bulletin describes joint inspections before scheduled works.'],
  ['Bengaluru', 2, 247, 0, 'Bengaluru hosts a regional supplier showcase', 'The sample report describes an event for small suppliers and local businesses.'],
].map(([city, topic, age, severity, title, summary], index) => ({
  id: 'IN-' + String(index + 1).padStart(3, '0'),
  city, topic: topics[topic + 2], severity, title, summary,
  region: cities[city][2],
  reported: new Date(+clock - age * hour),
  occurred: index % 7 === 4 ? null : new Date(+clock - (age + 1.5 + index % 3) * hour),
  verification: index % 4 === 1 ? 'Corroborated (sample)' : 'Single source (sample)',
}))

export function matches(report, query) {
  return [report.title, report.city, report.region, report.topic, report.summary]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase())
}

export function byWindow(report, hours, offset = 0) {
  const age = (+clock - +report.reported) / hour
  return age >= offset && age < offset + hours
}

export let instruments = [
  ['RELIANCE', 'Reliance Industries', 'NSE', 'Energy', 1418.75, 2.18],
  ['TCS', 'Tata Consultancy Services', 'NSE', 'Technology', 3440.20, -1.08],
  ['HDFCBANK', 'HDFC Bank', 'NSE', 'Financials', 920.30, 0.61],
  ['INFY', 'Infosys', 'NSE', 'Technology', 1571.45, 1.24],
  ['TATAPOWER', 'Tata Power', 'NSE', 'Energy', 382.60, 3.12],
  ['SBIN', 'State Bank of India', 'BSE', 'Financials', 834.70, -2.64],
  ['LT', 'Larsen & Toubro', 'BSE', 'Infrastructure', 3568.80, 0.89],
  ['MARUTI', 'Maruti Suzuki India', 'BSE', 'Automotive', 12881.20, -0.49],
]

export const sources = [
  ['Survey of India', 'Official national boundary and outline maps', 'https://surveyofindia.gov.in/pages/outline-maps-of-india'],
  ['India Meteorological Department', 'Weather and climate bulletins', 'https://mausam.imd.gov.in/'],
  ['Press Information Bureau', 'Government releases and announcements', 'https://www.pib.gov.in/'],
  ['National Stock Exchange', 'NSE instrument and exchange information', 'https://www.nseindia.com/'],
  ['BSE', 'BSE instrument and exchange information', 'https://www.bseindia.com/'],
]

export let dataSource = 'bundled'
export let feed = []
export let feedMeta = { lastRun: null, sources: {} }

// Replace the bundled sample data with rows from Neon when the API is available.
export async function loadData() {
  try {
    const [r, m] = await Promise.all([
      fetch('./api/reports').then(res => res.ok ? res.json() : Promise.reject(res.status)),
      fetch('./api/markets').then(res => res.ok ? res.json() : Promise.reject(res.status)),
    ])
    if (r.reports?.length) {
      reports = r.reports.map(row => ({
        id: row.id, city: row.city, region: row.region, topic: row.topic, severity: row.severity,
        title: row.title, summary: row.summary, verification: row.verification,
        reported: new Date(row.reported_at), occurred: row.occurred_at ? new Date(row.occurred_at) : null,
      }))
    }
    if (m.instruments?.length) {
      instruments = m.instruments.map(row => [row.symbol, row.name, row.exchange, row.sector, row.price, row.change_pct])
    }
    dataSource = 'neon'
  } catch {
    dataSource = 'bundled'
  }
  try {
    const f = await fetch('./api/feed').then(res => res.ok ? res.json() : Promise.reject(res.status))
    feed = (f.items || []).map(row => ({
      id: 'FD-' + row.id.slice(0, 6).toUpperCase(), kind: row.kind, outlet: row.outlet, source: row.source,
      title: row.title, summary: row.summary || '', link: row.link, thumbnail: row.thumbnail,
      city: row.city, region: row.region, topic: row.topic, severity: row.severity,
      reported: new Date(row.published_at), occurred: null,
      verification: 'Open source · ' + (row.kind === 'youtube' ? 'YouTube' : row.kind === 'gnews' ? 'Google News' : 'RSS'),
    }))
    feedMeta = { lastRun: f.lastRun ? new Date(f.lastRun) : null, sources: f.sources || {} }
    if (feed.length) {
      clock = new Date()
      // Located live items join the reports so the map, filters and priority queue include them.
      reports = [...feed.filter(item => item.city), ...reports]
      dataSource = 'live'
    }
  } catch {
    /* Live feed unavailable; keep database or bundled reports. */
  }
}
