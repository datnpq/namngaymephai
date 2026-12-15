-- Nằm Ngay Mé Phải Community: hồ sơ, báo cáo số trụ & kW, dữ liệu tổng hợp theo trạm.

CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  confirmed_count INTEGER NOT NULL DEFAULT 0,
  first_count INTEGER NOT NULL DEFAULT 0,
  day_key TEXT NOT NULL DEFAULT '',
  day_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS users_points ON users (points DESC);

-- Mỗi người chỉ có một báo cáo cho mỗi trạm (gửi lại thì cập nhật, không cộng thêm điểm).
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL,
  station_id TEXT NOT NULL,
  pillars INTEGER NOT NULL,
  max_kw REAL NOT NULL,
  current TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (uid, station_id)
);
CREATE INDEX IF NOT EXISTS reports_station ON reports (station_id);
CREATE INDEX IF NOT EXISTS reports_uid ON reports (uid, updated_at DESC);

-- Thông tin đang hiển thị trên bản đồ cho mỗi trạm.
CREATE TABLE IF NOT EXISTS station_facts (
  station_id TEXT PRIMARY KEY,
  pillars INTEGER NOT NULL,
  max_kw REAL NOT NULL,
  current TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
