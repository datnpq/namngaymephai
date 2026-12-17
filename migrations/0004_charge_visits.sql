CREATE TABLE IF NOT EXISTS charge_visits (
  uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  station_id TEXT NOT NULL,
  vehicle TEXT NOT NULL,
  payment TEXT NOT NULL,
  access TEXT NOT NULL CHECK (access IN ('yes','no','ask','unknown')),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (uid, station_id)
);
CREATE INDEX IF NOT EXISTS visits_recent ON charge_visits(station_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS visits_user ON charge_visits(uid, updated_at DESC);
