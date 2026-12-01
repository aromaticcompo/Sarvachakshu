CREATE TABLE IF NOT EXISTS cities (
  name text PRIMARY KEY,
  longitude double precision NOT NULL,
  latitude double precision NOT NULL,
  region text NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id text PRIMARY KEY,
  city text NOT NULL REFERENCES cities(name),
  topic text NOT NULL,
  severity smallint NOT NULL CHECK (severity BETWEEN 0 AND 2),
  title text NOT NULL,
  summary text NOT NULL,
  reported_at timestamptz NOT NULL,
  occurred_at timestamptz,
  verification text NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_reported_at_idx ON reports (reported_at DESC);
CREATE TABLE IF NOT EXISTS instruments (
  symbol text PRIMARY KEY,
  name text NOT NULL,
  exchange text NOT NULL,
  sector text NOT NULL,
  price numeric(12,2) NOT NULL,
  change_pct numeric(6,2) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS preferences (
  client_id uuid NOT NULL,
  key text NOT NULL CHECK (key IN ('bookmarks', 'pins', 'rules', 'analyst-history')),
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, key)
);
