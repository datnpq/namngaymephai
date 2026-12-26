ALTER TABLE users ADD COLUMN camp_bonus INTEGER NOT NULL DEFAULT 0;
CREATE TABLE camp_reports (
  site TEXT NOT NULL,
  uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  parking TEXT NOT NULL,
  sleeping TEXT NOT NULL,
  tent TEXT NOT NULL,
  road TEXT NOT NULL,
  fee TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(site, uid)
);
CREATE INDEX camp_uid ON camp_reports(uid,updated_at);
CREATE INDEX camp_date ON camp_reports(updated_at);
CREATE TRIGGER camp_first AFTER INSERT ON camp_reports
BEGIN
  UPDATE users SET camp_bonus=1, points=points+5 WHERE uid=NEW.uid AND camp_bonus=0;
END;
