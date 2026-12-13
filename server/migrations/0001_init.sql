-- One answer per device per round per day. No personal data: device ids are random UUIDs.
CREATE TABLE IF NOT EXISTS answers (
  day TEXT NOT NULL,
  round INTEGER NOT NULL,
  device TEXT NOT NULL,
  value REAL NOT NULL,
  t INTEGER NOT NULL,
  PRIMARY KEY (day, round, device)
);
CREATE INDEX IF NOT EXISTS answers_day_round ON answers (day, round);

-- Fixed-window rate limiting by hashed ip / device id.
CREATE TABLE IF NOT EXISTS rate (
  k TEXT PRIMARY KEY,
  window INTEGER NOT NULL,
  n INTEGER NOT NULL
);

-- Aggregated daily counters only (completions, shares, twins, practice sessions).
CREATE TABLE IF NOT EXISTS events (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, name)
);
