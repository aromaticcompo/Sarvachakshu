// Free, key-less feeds. Add or remove sources here.
const gnews = q => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:2d') + '&hl=en-IN&gl=IN&ceid=IN:en'
const yt = id => 'https://www.youtube.com/feeds/videos.xml?channel_id=' + id

export const sources = [
  // Indian news outlets (RSS)
  { name: 'The Hindu', kind: 'news', url: 'https://www.thehindu.com/news/national/feeder/default.rss' },
  { name: 'Indian Express', kind: 'news', url: 'https://indianexpress.com/section/india/feed/' },
  { name: 'Hindustan Times', kind: 'news', url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml' },
  { name: 'Times of India', kind: 'news', url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms' },
  { name: 'NDTV', kind: 'news', url: 'https://feeds.feedburner.com/ndtvnews-india-news' },
  { name: 'India Today', kind: 'news', url: 'https://www.indiatoday.in/rss/1206514' },
  { name: 'News18', kind: 'news', url: 'https://www.news18.com/commonfeeds/v1/eng/rss/india.xml' },
  { name: 'Scroll', kind: 'news', url: 'https://feeds.feedburner.com/ScrollinArticles.rss' },
  { name: 'The Print', kind: 'news', url: 'https://theprint.in/feed/' },
  { name: 'Deccan Herald', kind: 'news', url: 'https://www.deccanherald.com/india/rssfeed.xml' },
  { name: 'PIB', kind: 'news', url: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3' },

  // Google News topic searches (India edition)
  ...[
    'India flood OR cyclone OR landslide', 'India earthquake', 'India protest OR strike OR bandh',
    'India blast OR explosion OR attack', 'India cyberattack OR data breach', 'India power outage',
    'India train accident OR derailment', 'India border OR LoC OR ceasefire', 'India heatwave OR cold wave',
    'India curfew OR internet shutdown',
  ].map(q => ({ name: 'Google News: ' + q.replace(/^India /, ''), kind: 'gnews', url: gnews(q) })),

  // YouTube news / OSINT channels (public channel feeds)
  { name: 'YouTube · NDTV', kind: 'youtube', url: yt('UCZFMm1mMw0F81Z37aaEzTUA') },
  { name: 'YouTube · India Today', kind: 'youtube', url: yt('UCYPvAwZP8pZhSMW8qs7cVCw') },
  { name: 'YouTube · WION', kind: 'youtube', url: yt('UC_gUM8rL-Lrg6O3adPW9K1g') },
  { name: 'YouTube · The Hindu', kind: 'youtube', url: yt('UC7Y8Q4sk-ZlJjzk2D3j2u1Q') },
  { name: 'YouTube · Hindustan Times', kind: 'youtube', url: yt('UCVIhtnySwyX0USLvCvyLTMw') },
  { name: 'YouTube · DD News', kind: 'youtube', url: yt('UCKwucPzHZ7zCUIf7If-Wo1g') },
]
