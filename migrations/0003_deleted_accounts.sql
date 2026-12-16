-- Dấu vết ngắn hạn của tài khoản đã xóa, chỉ để chống lạm dụng:
-- chặn token cấp trước lúc xóa (token Firebase còn sống tới ~1 giờ) tạo lại hồ sơ,
-- và giữ hạn mức báo cáo trong ngày. Chỉ lưu mã băm SHA-256 của uid, tự dọn sau 2 ngày.
CREATE TABLE IF NOT EXISTS deleted_accounts (
  uid_hash TEXT PRIMARY KEY,
  deleted_at INTEGER NOT NULL,
  day_key TEXT,
  day_count INTEGER NOT NULL DEFAULT 0
);
