CREATE TABLE place_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place TEXT NOT NULL,
  uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  proof TEXT NOT NULL,
  challenge TEXT NOT NULL UNIQUE,
  photo TEXT NOT NULL,
  hours TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected','revoked')),
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER
);
CREATE UNIQUE INDEX place_owner ON place_claims(place) WHERE status='verified';
CREATE UNIQUE INDEX own_request ON place_claims(place,uid) WHERE status='pending';
CREATE INDEX claims_by_user ON place_claims(uid,created_at);
CREATE TRIGGER resolve_place_claim AFTER UPDATE OF status ON place_claims
WHEN NEW.status='verified'
BEGIN
  UPDATE place_claims SET status='rejected', reviewed_at=NEW.reviewed_at
  WHERE place=NEW.place AND status='pending';
END;
CREATE TRIGGER forget_place_proof AFTER UPDATE OF status ON place_claims
WHEN NEW.status <> 'pending'
BEGIN
  UPDATE place_claims SET proof='', photo=CASE WHEN NEW.status='verified' THEN NEW.photo ELSE '' END
  WHERE id=NEW.id;
END;
