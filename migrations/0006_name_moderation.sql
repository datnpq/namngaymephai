-- Báo cáo và ẩn tên hiển thị không phù hợp trên bảng xếp hạng (App Store 1.2, Google Play UGC).

-- Mã ngẫu nhiên để người khác chỉ đúng một dòng trên bảng xếp hạng mà không lộ uid.
ALTER TABLE users ADD COLUMN public_id TEXT;
UPDATE users SET public_id = lower(hex(randomblob(8))) WHERE public_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_public_id ON users (public_id);
-- Trigger thay vì sửa câu INSERT: bản máy chủ cũ (chưa biết cột này) vẫn tạo hồ sơ đúng.
CREATE TRIGGER IF NOT EXISTS users_public_id_fill
AFTER INSERT ON users WHEN NEW.public_id IS NULL
BEGIN
  UPDATE users SET public_id = lower(hex(randomblob(8))) WHERE uid = NEW.uid;
END;

-- 0: bình thường. 1: đang ẩn (đổi tên cũng không tự hiện lại, chờ duyệt).
-- 2: đã duyệt là ổn, báo cáo thêm không tự ẩn nữa; đổi tên thì về 0.
ALTER TABLE users ADD COLUMN name_state INTEGER NOT NULL DEFAULT 0;
-- Khoá: không góp được nữa và không còn trên bảng xếp hạng.
ALTER TABLE users ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0;

-- Mỗi người báo một tên một lần. nickname là tên tại lúc báo: đổi tên rồi thì báo cáo cũ không tính.
CREATE TABLE IF NOT EXISTS name_reports (
  target_uid TEXT NOT NULL,
  reporter_uid TEXT NOT NULL,
  nickname TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (target_uid, reporter_uid)
);
CREATE INDEX IF NOT EXISTS name_reports_reporter ON name_reports (reporter_uid, created_at DESC);
