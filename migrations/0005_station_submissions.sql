-- "Báo trạm mới": trạm do thành viên đề xuất, chỉ công khai sau khi duyệt.
-- Mã công khai của trạm là cm-<id>; AUTOINCREMENT để mã không bao giờ bị dùng lại.
CREATE TABLE IF NOT EXISTS station_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  address TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  pillars INTEGER,
  max_kw REAL,
  current TEXT CHECK (current IN ('AC', 'DC', 'AC+DC')),
  -- Chỉ người duyệt đọc, không bao giờ trả ra API công khai.
  note TEXT,
  -- Mức thưởng chốt lúc gửi (lấy từ POINTS trong src/community/rules.ts).
  reward INTEGER NOT NULL DEFAULT 0,
  confirm_reward INTEGER NOT NULL DEFAULT 0,
  rewarded INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER
);
CREATE INDEX IF NOT EXISTS station_submissions_status ON station_submissions (status, id);
CREATE INDEX IF NOT EXISTS station_submissions_uid ON station_submissions (uid, created_at DESC);
CREATE INDEX IF NOT EXISTS station_submissions_lat ON station_submissions (lat);

-- Người thứ hai trở đi báo cùng một chỗ: tính là xác nhận. Tên/mạng họ gõ giúp người duyệt đối chiếu.
CREATE TABLE IF NOT EXISTS station_submission_confirmations (
  submission_id INTEGER NOT NULL,
  uid TEXT NOT NULL,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (submission_id, uid)
);
CREATE INDEX IF NOT EXISTS station_submission_confirmations_uid ON station_submission_confirmations (uid, created_at DESC);

-- Hạn mức gửi trong ngày, và bản giữ lại 2 ngày để xóa tài khoản không thành cách lách.
ALTER TABLE users ADD COLUMN submit_day TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN submit_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deleted_accounts ADD COLUMN submit_day TEXT NOT NULL DEFAULT '';
ALTER TABLE deleted_accounts ADD COLUMN submit_count INTEGER NOT NULL DEFAULT 0;

-- Duyệt là một câu UPDATE duy nhất: đổi trạng thái và cộng điểm cùng thành công hoặc cùng không.
-- `rewarded` giữ cho việc duyệt lại (kể cả sau khi gỡ) không cộng điểm lần hai.
CREATE TRIGGER IF NOT EXISTS station_submission_approved
AFTER UPDATE OF status ON station_submissions
WHEN NEW.status = 'approved' AND OLD.status <> 'approved' AND NEW.rewarded = 0
BEGIN
  UPDATE users SET points = points + NEW.reward WHERE uid = NEW.uid;
  UPDATE users SET points = points + NEW.confirm_reward
    WHERE uid IN (SELECT uid FROM station_submission_confirmations WHERE submission_id = NEW.id);
  UPDATE station_submissions SET rewarded = 1 WHERE id = NEW.id;
END;
